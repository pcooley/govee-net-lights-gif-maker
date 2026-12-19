# Identifying Govee lights (#138)

## Decision

Lead with the familiar Govee product family and a verified nominal physical size.
Keep the model code in brackets to confirm a match. Display animation dimensions
separately as columns × rows and total canvas pixels. A flat net has width and
height; depth is not useful for choosing its animation profile.

The selector preserves Govee's listed size order so buyers can match their box.
For example, H6811 is listed as 2.8 × 9.4 ft. The visible selected-profile summary
spells out its horizontal layout as 9.4 ft wide × 2.8 ft high, followed by the
40 × 12 pixel canvas. This avoids swapping the order without explanation or
confusing feet with pixels. The summary wraps at narrow widths even if the native
select truncates a long option. Identification help explains the product label,
Govee Home device information and nominal size rounding.

The same summaries update after model selection, project restore and linked
project import through the existing model layout function. Model identifiers,
storage keys, GIF dimensions, calibration and Govee Home device names are kept as
existing profile data. Product display names are separate metadata.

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
