# Himanshu B A · Cinematic 3D Portfolio

A scroll-driven 3D portfolio built like a film. Every scroll moves a camera along a spline through
eight scenes, with letterbox bars, film grain, bloom and a running timecode.

**Live:** https://himanshu-b-a.github.io/Profile_Website_Himanshu-B-A/

| Chapter | Scene |
| --- | --- |
| 00 · Origin | Noise-displaced iridescent core you can poke, then a dive through a hexagon tunnel |
| 01 · The Mind | 3D neural network with signals racing along its synapses |
| 02 · The Journey | Camera dollies along a glowing timeline of crystals, from SJM Polytechnic to ISRO |
| 03 · The Arsenal | Drag-to-spin sphere of skills; hover a group to light it up |
| 04 · Live in Production | MedicoERP, Dental Clinic OS and the JJMMC Microbiology portal on 3D screens over a reflective floor |
| 05 · The Archive | Rotating carousel of projects with case-file modals |
| 06 · Voices | Recommendations over a procedural planet, with a satellite |
| 07 · The Next Scene | Black hole with an accretion disk, plus contact details |

## Stack

React 19 · Vite · three.js · @react-three/fiber · drei · postprocessing · Lenis · Framer Motion

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173/Profile_Website_Himanshu-B-A/
npm run build    # production build in dist/
```

## Editing content

Everything you read on the site lives in [`src/data.js`](src/data.js): profile, stats, journey,
skills, live products, projects and testimonials. Screenshots of the live products are in
`public/screens/`, project images in `public/projects/`, and the résumé is `public/Himanshu_B_A_Resume.pdf`.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to
GitHub Pages. One-time setup: in the repository go to **Settings → Pages → Build and deployment**
and set **Source** to **GitHub Actions**.
