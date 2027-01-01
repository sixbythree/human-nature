# Human Nature

**Tend a digital garden with your body, and learn about the plants you grow.**

Human Nature began as Assignment 8 for *Shared Minds* (NYU ITP, Fall 2026). Raise both hands for sun, put your palms together for rain, hold up an OK sign to sow seeds, point at a plant to learn what it is, and karate chop to cut weeds. It was shown at the ITP Winter Show 2026.

## Folders

| Folder | What it is |
| --- | --- |
| [`app/`](app/) | The working version: your own garden. Add `?itp` for Winter Show mode |
| [`original/`](original/) | The class version as submitted on 2026-11-03, frozen. Includes the assignment brief |
| `media/` | Local recordings (not committed; `*.mov` is gitignored) |

## Try it

The camera needs `localhost` or `https`:

```sh
cd human-nature
npx serve .          # or: python3 -m http.server
# open http://localhost:3000/app/
```

There's no camera? Choose **Use the keyboard**. Hold `O` for sun, `R` for rain, `S` throws seeds at the mouse, click a plant to select or pick it, `C` cuts it, `1`–`0` choose a seed, `B` opens the plant book, drag to look around, `Esc` pauses, `M` shows the webcam in the corner.

## Stack

- [ml5.js](https://ml5js.org/) `bodyPose` + `handPose` for gestures, in [`app/gestures.js`](app/gestures.js)
- HTML canvas for the field, plants and scenery
- Firebase (Firestore + Google sign-in) for saved farms. This currently uses the class project `shared-mindsf26`
- No build step: plain HTML, CSS and ES modules

## Show setup

Either a TV, about 43 to 55 inches, or a 31" Planar monitor if ITP provides one. The webcam is centred on top of the screen. The player stands about 6 feet back, with a clear area roughly 6 ft wide × 8 ft deep. The setup needs power, reliable internet, and even light on the player.
