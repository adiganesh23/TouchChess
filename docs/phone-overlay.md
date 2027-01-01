# Phone overlay mode: print geometry

Phone overlay mode (Access tab → Touch → Phone overlay mode) shows one quarter of the board at a time, at a fixed size and position, so a 3D-printed grid laid on the phone lines up with the squares. It was designed for the **iPhone 17** (6.3-inch screen, 460 pixels per inch, 402 CSS pixels wide).

## Sizes

All sizes are on the screen, measured from the **top-left corner of the board**. 1 mm is 6.0375 CSS px at the default size.

| Part | Size | Position |
|---|---|---|
| Board | 64 × 64 mm: 4 × 4 squares of **16 mm** (96.6 CSS px) | Centred across the screen. Top edge 12 CSS px (about 2 mm) below the top safe area |
| Gap under the board | 4 mm | |
| Quarter buttons | 2 × 2 block, 64 mm wide and 22 mm tall. Each button is 31 × 10 mm, with 2 mm between buttons | Starts 68 mm below the top of the board |
| Message and tool area | The rest of the screen | Starts 3 mm below the buttons (93 mm below the top of the board) |

The buttons are laid out like the quarters: the top-left button shows the top-left quarter of the board, and so on.

| Button | Playing White | Playing Black |
|---|---|---|
| Top left | a5–d8 | e1–h4 |
| Top right | e5–h8 | a1–d4 |
| Bottom left | a1–d4 | e5–h8 |
| Bottom right | e1–h4 | a5–d8 |

## Why 96.6 px

An iPhone 17 screen has 460 physical pixels per inch and 3 physical pixels per CSS pixel. 16 mm is 16 ÷ 25.4 × 460 = 289.8 physical pixels, which is 96.6 CSS pixels. Four squares are 386.4 CSS px, which leaves about 8 px at each side of the 402 px screen.

## Calibrating

Sizes in a browser are never exactly right on every phone, so calibrate once: Access tab → **Calibrate the overlay**.

- The screen shows the 64 mm frame with millimetre marks along its top and left edges, and the outlines of the four buttons.
- Hold a ruler against the screen, or lay the printed grid on it.
- **Smaller / Bigger** change each square by 0.2 CSS px (0.03 mm). **Up / Down / Left / Right** move the whole layout by 1 CSS px.
- **Reset to iPhone 17** goes back to 96.6 px squares, centred, 12 px down.
- The result is saved on the device (browser storage) and used every time.

The vertical position depends on how the app is opened: Safari, or installed on the Home Screen. Calibrate in the way the student will use it. Installing it on the Home Screen is best, because Safari's toolbars can change the visible area.

## Printing tips

- Walls between openings should sit centred on the square edges. Keep them thin (about 1.5–2 mm) so most of each square can still be touched.
- Touch needs skin contact through the opening. A raised rim around each opening helps fingers find it without covering the screen.
- Mark one corner (for example, a notch at the bottom left) so the grid always goes on the same way round.
- The four button openings should be the same shape as the buttons above, so the student can feel where the quarters are.
