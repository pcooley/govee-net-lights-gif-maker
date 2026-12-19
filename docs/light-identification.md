# Identifying Govee lights (#138)

## Decision

Use the approved succinct option 1. Put Govee in the menu group headings and
keep individual options short: **Net Lights · 9.4×2.8 ft [H6811]**. Remove Outdoor
from display copy and use normal word spacing, with no spaces around ×.
Physical sizes consistently mean width × height; explain that once in the help.
This replaces the initial package-order label proposal. The selected summary is
**Net Lights [H6811] · 9.4×2.8 ft**, with **Canvas: 40×12 pixels (480 total)** on a
separate secondary line. The Govee brand remains in the control label and group
headings without repetition in each option or summary.

The experimental profiles keep a separate labelled group and their existing
hardware-verification notice. Unknown physical sizes stay omitted; menu options
can use an explicitly labelled px fallback. Dimensions in feet and pixels are
never presented as interchangeable. Removing Outdoor is a brevity decision, not
an assertion about waterproof ratings of every supported product.

The summary wraps at narrow widths even if the native select truncates a long
option. Identification help explains width/height, package order/rounding,
product labels and Govee Home device information. Summaries update through the
existing model-layout function on selection and restore. Model identifiers,
storage keys, GIF dimensions, calibration and Govee Home device names remain
existing profile data.

## Source review, December 2026

Primary manufacturer sources:

- [Govee Net Lights](https://us.govee.com/products/led-net-lights) lists H6811 as
  2.8 × 9.4 ft and H6810 as 2.8 × 4.7 ft. The existing Studio profiles already use
  widths of 9.4 and 4.7 feet for their house previews.
- [Govee's net-light sizing guide](https://us.govee.com/blogs/christmas-decorations/best-net-lights-for-bushes)
  confirms the two panel sizes and 480/240 LEDs. UI total counts are labelled
  canvas pixels, calculated from Studio dimensions rather than generalized to
  every device's physical LED count.
- [Curtain Lights 2](https://us.govee.com/products/govee-curtain-lights-2) FAQ lists
  H70B3 as 4.9 × 6.6 ft, H70B4 as 9.8 × 6.6 ft and H70B5 as 14.8 × 6.6 ft.
  Some selector copy rounds the height to 6.5 ft. Use the FAQ's nominal dimensions
  with the model code as the definitive identifier.
- [Curtain Lights Pro](https://us.govee.com/products/govee-curtain-lights-pro)
  explicitly notes a width revision from 5.41 to 5.21 feet. Do not present one
  exact physical size as identifying every H70B6 unit.
- [Lightwall](https://us.govee.com/products/govee-lightwall) search results list a
  frame size separately. Frame size/orientation was not sufficiently verified
  for this change, so omit physical dimensions for H70B8. The product name and
  Studio canvas still identify this unique profile.

Omit physical size for H70B1 and H70BC where this review did not establish a
sufficiently clear current size. Preserve existing product-family names. H70BC's
20 × 20 remains an experimental Studio assumption, not a new hardware claim.
All curtain profiles retain their experimental/hardware-verification notice.

## Validation

The new tests check buyer-facing names, listed-size versus canvas-size distinction,
selection/reload, all nine stable model values, experimental notices, size omission
and responsive layout. Existing native-size GIF and project restoration tests
continue to exercise profile identity. This is an identification/UI change, not
a new calibration or export format. Physical hardware playback is not required
to substantiate these labels; existing experimental profile limitations remain.
