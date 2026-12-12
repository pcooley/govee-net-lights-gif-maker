'use strict';

// Broad Northern Hemisphere windows. Festival timing can vary within its window.
const promptIdeaCollections = [
  {
    category: 'Winter', months: [12, 1, 2], prompts: [
      'A scarf-wearing snowman does two little sidesteps while blue snowflakes drift down.',
      'Three penguins waddle across the ice and pause to flap their flippers together.',
      'A warm cabin window glows as soft snow sweeps past the chimney.',
      'A blue sled glides over a white hill and sends up a tiny puff of snow.',
      'Green and teal northern lights ripple above a row of still, snowy peaks.',
      'Three pairs of bright mittens sway on a clothesline in alternating colors.',
      'A mug of cocoa sends up three curls of steam that disappear one by one.',
      'A red cardinal hops between two evergreen branches while snow falls.',
      'A big icy snowflake opens and closes like a slow kaleidoscope.',
      'A small fox walks past frosted pines, pauses, and flicks its orange tail.'
    ]
  },
  {
    category: 'Spring', months: [3, 4, 5], prompts: [
      'Pink tulips pop open one after another as a tiny bee zigzags above them.',
      'A yellow rain boot hops over a blue puddle, making two little splashes.',
      'A white bunny bounds through short grass while pink petals drift past.',
      'A rainbow grows from two clouds after a line of blue raindrops disappears.',
      'Three frogs take turns hopping over lily pads under a softly rippling pond.',
      'A snail inches past three daisies and stretches its antennae toward the last one.',
      'A red kite rises and dips against a pale-blue cloud while its ribbon waves.',
      'A pink butterfly flutters from a yellow flower to a purple flower.',
      'A ladybug climbs a green stem and spreads its red wings at the top.',
      'A chick cracks open a cream-colored egg, peeks out, and wiggles its beak.'
    ]
  },
  {
    category: 'Summer', months: [6, 7, 8], prompts: [
      'A yellow sailboat rocks on a teal wave as a small cloud drifts in the opposite direction.',
      'A red crab shuffles sideways and raises one claw before shuffling back.',
      'A purple octopus waves one arm as three cyan bubbles rise past it.',
      'Three colored ice pops wiggle while small droplets fall underneath.',
      'A blue whale swims by and sends a little fountain of water into the air.',
      'Two green sea turtles paddle through light-blue bubbles at different speeds.',
      'A striped beach ball rolls under a stationary red-and-white umbrella.',
      'Big yellow fireflies drift over dark grass and glow softly in staggered turns.',
      'A watermelon slice spins to show its bright red face and then its green edge.',
      'A warm sun sinks behind blue waves, leaving a short trail of gold across the water.'
    ]
  },
  {
    category: 'Autumn', months: [9, 10, 11], prompts: [
      'Red and gold leaves drift sideways, turning as they fall past a dark tree.',
      'An orange fox trots over fallen leaves and peeks back over its tail.',
      'Three apples roll from a little cider cart and stack into a red pyramid.',
      'A squirrel carries an acorn across a branch and pauses to lift it proudly.',
      'A gold moon rises behind a row of red and orange trees.',
      'Three orange pumpkins tip gently on a hay wagon as it rolls to the left.',
      'A line of geese flaps above a still lake as two golden leaves float down.',
      'A hedgehog walks through an amber leaf pile, making the top leaves bounce.',
      'A little scarecrow raises each straw arm in turn while a blackbird hops by.',
      'A green tractor pulls two gold hay bales across a field at sunset.'
    ]
  },
  {
    category: 'Halloween', months: [10], prompts: [
      'Two orange jack-o’-lanterns grin while a shy white ghost floats between them.',
      'Three purple bats dip under a golden crescent moon, taking turns flapping.',
      'A black cat with yellow eyes moonwalks past a small glowing pumpkin.',
      'A tiny spider gently yo-yos on a thread and waves one leg at the bottom.',
      'A purple potion pot makes cyan bubbles that grow and pop one at a time.',
      'A friendly ghost peeks out of a crooked cabin window and ducks back inside.',
      'Three wrapped candies hop in a line past a tiny Halloween doorstep.',
      'A crooked broom swoops under a violet moon with a few orange sparks trailing behind.',
      'A grinning skeleton taps one foot, then the other, between two pumpkins.',
      'A lantern lights a path as little costume silhouettes march slowly past.'
    ]
  },
  {
    category: 'Diwali', months: [10, 11], prompts: [
      'Three terracotta diyas glow at dusk, with their golden flames leaning in turn.',
      'A symmetrical pink-and-gold rangoli opens outward one ring at a time.',
      'Two steady clay lamps frame a pink lotus that opens its petals slowly.',
      'An orange marigold garland sways gently above a red doorway.',
      'Small gold ladoos roll into a festive sweets box and settle into a neat row.',
      'A row of diyas lights from the center outward along a welcoming doorstep.',
      'Gold sparkler trails curl slowly above two still clay lamps.',
      'A gold bell swings under green leaves while a few amber sparks float upward.',
      'A blue-and-pink rangoli shifts its colored petals around a still gold center.',
      'A lotus and two warm lamps glow between scattered orange marigold petals.'
    ]
  },
  {
    category: 'Hanukkah', months: [11, 12], prompts: [
      'A hanukkiah starts with the raised shamash lit, then lights eight candles one by one and holds the full glow.',
      'Three blue dreidels turn from broad face to narrow edge at staggered speeds.',
      'Gold gelt coins bounce once and land beside a stationary blue dreidel.',
      'Two golden latkes flip gently over a dark pan and land side by side.',
      'A pink jelly doughnut rolls past and pauses to show a red jam center.',
      'A blue window frames four pairs of candle flames and a raised shamash.',
      'Tiny musical notes sway beside a fully lit hanukkiah without touching the candles.',
      'Two small ribboned gifts wiggle beneath a steady gold candle glow.',
      'A dreidel spins between two piles of gelt that each catch a gold sparkle.',
      'A row of warm latkes slides across a blue plate while a dreidel wobbles nearby.'
    ]
  },
  {
    category: 'Christmas & New Year', months: [12, 1], prompts: [
      'A bright red sleigh glides behind a reindeer while gentle snow falls.',
      'Three gingerbread figures each kick one foot in a little wave from left to right.',
      'A golden star twinkles above a green tree as red lights ripple down the branches.',
      'Two red stockings rock gently over a warm amber fireplace.',
      'A tiny snow-covered village lights its cottage windows one after another.',
      'A gold bell swings to the left and right between green pine sprigs.',
      'A gift opens to reveal a white star that rises and settles back inside.',
      'A striped candy cane slides past three green trees in falling snow.',
      'Gold, pink, and teal fireworks bloom slowly in three small arcs over a midnight skyline.',
      'A row of little stars counts down by dimming in order, then a gold burst opens in the center.'
    ]
  },
  {
    category: 'Lunar New Year', months: [1, 2], prompts: [
      'Three red lanterns bob down a dark street with warm golden tassels.',
      'A red dragon head leads a long golden tail that ripples from left to right.',
      'A little lion hops twice beside a red drum that beats in time.',
      'Two red envelopes slide toward the middle and reveal a small gold sparkle.',
      'Mandarin oranges settle one by one into a bright red bowl.',
      'Three white dumplings rock gently as pale steam rises above a round table.',
      'A bright fish swims past another under soft, rippling blue water.',
      'Pink spring blossoms drift between two steadily glowing red lanterns.',
      'Small gold sparks open in arcs above a row of red paper decorations.',
      'A golden crescent moon hangs over two lanterns swaying in opposite directions.'
    ]
  },
  {
    category: 'Anytime', months: [], prompts: [
      'A tiny blue robot rolls left, waves one arm, then rolls right.',
      'A red rocket flies past a ringed purple planet, leaving a short gold trail.',
      'A pink birthday cake holds still while its candles twinkle in sequence.',
      'Three balloons float upward at different speeds, then drift back into view.',
      'Two bright pixels play a slow game of ping-pong between short paddles.',
      'A sleepy cat blinks twice, curls up, and gently flicks its tail.',
      'A line of colorful blocks drops into a simple mosaic from left to right.',
      'A little gold crown bounces above a teal treasure chest that slowly opens.',
      'A happy cupcake hops once as a tiny star rises from its frosting.',
      'A red heart grows by two pixels on each beat, with blue sparkles circling it.'
    ]
  }
];

function createPromptIdeaPicker(random = Math.random) {
  let slot = 5;
  let anytimeSlot = 0;
  let previous;
  return function pickPromptIdea(date = new Date()) {
    if (slot === 5) {
      anytimeSlot = Math.floor(random() * 5);
      slot = 0;
    }
    const month = date.getMonth() + 1;
    const seasonal = slot++ !== anytimeSlot;
    const eligible = promptIdeaCollections
      .filter(({ months }) => seasonal ? months.includes(month) : months.length === 0)
      .flatMap(({ category, prompts }) => prompts.map(prompt => ({ category, prompt })))
      .filter(({ prompt }) => prompt !== previous);
    const idea = eligible[Math.floor(random() * eligible.length)];
    previous = idea.prompt;
    return idea;
  };
}

// Wrangler bundles the same curated library into the inspiration endpoint.
if (typeof module === 'object' && module.exports) module.exports = promptIdeaCollections;
