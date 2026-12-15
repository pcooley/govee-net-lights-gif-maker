'use strict';

// IDB serializes overlapping readwrite transactions, including across tabs.
// Each edit commits a recoverable snapshot first. Debounced compression may
// replace only its own revision, never a newer edit or a deleted record.
const projectStore = (() => {
  const stores = ['projects', 'payloads', 'settings'];
  const timers = new Map();
  let db;
  let channel;

  let compressed;
  function open(onChange, onCompressed) {
    compressed = onCompressed;
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('netlight-studio', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        database.createObjectStore('projects').createIndex('edited', 'edited');
        database.createObjectStore('payloads');
        database.createObjectStore('settings');
      };
      request.onerror = request.onblocked = () => reject(Error('Project database unavailable'));
      request.onsuccess = () => {
        db = request.result;
        db.onversionchange = () => db.close();
        if (globalThis.BroadcastChannel) {
          channel = new BroadcastChannel('netlight-studio-projects');
          channel.onmessage = onChange;
        }
        resolve();
      };
    });
  }

  function transaction(names, mode, work) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(names, mode);
      let value, failure;
      const fail = error => {
        failure = error;
        tx.abort();
      };
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(failure || tx.error || Error('Save interrupted'));
      const table = name => tx.objectStore(name);
      try {
        work(table, result => { value = result; }, fail);
      } catch (error) {
        fail(error);
      }
    });
  }

  function list() {
    return transaction(['projects','settings'], 'readonly', (table, done) => {
      const result = { projects: [], active: {} };
      table('projects').index('edited').getAll().onsuccess = e => {
        result.projects = e.target.result.reverse();
      };
      table('settings').get('active').onsuccess = e => { result.active = e.target.result || {}; };
      done(result);
    });
  }

  async function read(id) {
    const pair = await transaction(['projects','payloads'], 'readonly', (table, done) => {
      const pair = {};
      for (const name of ['projects','payloads']) {
        table(name).get(id).onsuccess = e => { pair[name] = e.target.result; };
      }
      done(pair);
    });
    const { draft, animation } = pair.payloads;
    const frames = await projectCodec.unpack(animation, lightModels.get(pair.projects.model));
    return { ...draft, frames, id, revision: pair.projects.revision };
  }

  function active(table, model, id, remove = false, onlyIfMissing = false) {
    const settings = table('settings');
    settings.get('active').onsuccess = e => {
      const map = e.target.result || {};
      if (remove) {
        if (map[model] === id) delete map[model];
      } else if (!onlyIfMissing || !map[model]) map[model] = id;
      settings.put(map, 'active');
    };
  }

  function select(entry) {
    return transaction(['projects','settings'], 'readwrite', (table, done, fail) => {
      table('projects').get(entry.id).onsuccess = e => {
        if (e.target.result?.revision !== entry.revision) return fail(Error('Project changed in another tab'));
        active(table, entry.model, entry.id);
      };
    });
  }

  function compact(entry, draft, raw) {
    const { id, revision } = entry;
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(async () => {
      timers.delete(id);
      try {
        const animation = await projectCodec.compress(raw);
        if (animation === raw) return;
        const size = await transaction(['projects','payloads'], 'readwrite', (table, done) => {
          table('projects').get(id).onsuccess = e => {
            const meta = e.target.result;
            if (meta?.revision !== revision) return;
            meta.bytes += animation.data.length - raw.data.length;
            table('projects').put(meta, id);
            table('payloads').put({ draft, animation }, id);
            done(meta.bytes);
          };
        });
        if (size) compressed?.(id, revision, size);
      } catch {
        // The uncompressed snapshot is already durable.
      }
    }, 300));
  }

  async function write(entry, project, migrationKey, wasActive = true, revision = createProjectId()) {
    const { id, model, filename, edited } = entry;
    const { frames, revision: previous, ...fields } = project;
    const draft = structuredClone(fields);
    const animation = projectCodec.pack(frames, lightModels.get(model));

    const bytes = animation.data.length + new TextEncoder().encode(JSON.stringify({
      draft, filename, model, id, animation: { ...animation, data: undefined }
    })).length;
    const meta = { id, model, filename, edited, revision, bytes };
    if (migrationKey) {
      const decoded = await projectCodec.unpack(animation, lightModels.get(model));
      if (decoded.some((frame, i) => frame.some((rgb, j) => rgb !== frames[i][j]))) throw Error('Migration failed');
    }
    const saved = await transaction(stores, 'readwrite', (table, done, fail) => {
      const metadata = table('projects');
      const payloads = table('payloads');
      const settings = table('settings');
      function insert() {
        metadata.get(id).onsuccess = e => {
          const old = e.target.result;
          if (old?.revision !== previous || (old && old.model !== model)) {
            return fail(Error('Project changed or deleted in another tab.'));
          }
          metadata.put(meta, id);
          payloads.put({ draft, animation }, id);
          if (wasActive) active(table, model, id, false, !!migrationKey);
          if (migrationKey) {
            // Verify stored bytes and settings before committing the migration marker.
            payloads.get(id).onsuccess = result => {
              const copy = result.target.result;
              if (JSON.stringify(copy) !== JSON.stringify({ draft, animation })) return fail(Error('Migration mismatch'));
              settings.put(true, migrationKey);
            };
          }
          done(meta);
        };
      }
      if (!previous) {
        settings.get('deleted:' + id).onsuccess = e => {
          if (e.target.result && !migrationKey) return fail(Error('Project deleted in another tab.'));
        };
      }
      if (migrationKey) settings.get(migrationKey).onsuccess = e => { if (!e.target.result) insert(); };
      else insert();
    });
    if (saved) {
      compact(meta, draft, animation);
      channel?.postMessage(id);
    }
    return saved;
  }

  async function remove(entry) {
    const { id, model, revision } = entry;
    await transaction(stores, 'readwrite', (table, done, fail) => {
      table('projects').get(id).onsuccess = e => {
        if (e.target.result?.revision !== revision) return fail(Error('Project changed in another tab'));
        table('settings').put(true, 'deleted:' + id);
        table('projects').delete(id);
        table('payloads').delete(id);
        active(table, model, id, true);
      };
    });
    clearTimeout(timers.get(id));
    timers.delete(id);
    channel?.postMessage(id);
  }

  function migrated(key) {
    return transaction(['settings'], 'readonly', (table, done) => {
      table('settings').get(key).onsuccess = e => done(!!e.target.result);
    });
  }

  return { open, list, read, write, remove, select, migrated };
})();
