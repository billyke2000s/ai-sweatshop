# AI Sweatshop

**A first-person 3D workspace for managing real AI coding agents.**

Build a virtual software company on your PC. Hire AI developers, assign projects, coordinate teams, review their work and watch progress from inside an interactive office.

![AI Sweatshop project workspace](docs/screenshots/project-office.jpg)

## Features

- **AI workers:** connect Claude Code and OpenAI Codex, create named workers, and select models individually.
- **Autonomous teams:** delegate development, hire specialists, coordinate testing and request independent code reviews.
- **Project management:** organise projects into rooms, track jobs and issues, share project memory and record meeting decisions.
- **Git integration:** isolate concurrent changes, review and merge work, and undo supported changes.
- **Live progress:** monitor worker status, inspect real project screenshots and test in a hidden browser.
- **Provider fallback:** continue eligible Claude jobs with Codex when Claude's allowance runs out.
- **Interactive office:** walk between desks, change office appearance, and use voice dictation or mobile controls.

## Getting started

Supports Windows 10 and 11.

1. Download **AI-Sweatshop.zip** from the [latest release](../../releases/latest), or [download the latest source](../../archive/refs/heads/main.zip) for version 8.28. The source ZIP requires Python 3.10 or newer.
2. Extract the archive and run **Start.cmd**.
3. Open the office menu with **M**, connect Claude or ChatGPT, and sign in through the corresponding CLI.
4. Add a project, hire a worker and assign a task.

The application uses your existing Claude Code or Codex access. AI work consumes your provider allowance. The office interface runs locally.

## Controls

| Action | Key |
| --- | --- |
| Move | WASD |
| Look | Mouse |
| Interact | E |
| Directory | Tab |
| Main menu | M |
| Free mouse | Esc |

Phone access is optional and disabled by default. Enable it in the menu only on a trusted local network. The temporary access link allows control of the office.

## Screenshots

Actual in-app screenshots of a demo office, with sample workers and projects rather than private data. Click an image to inspect it at full size.

### Explore the office

| Reception | Project workspace |
| --- | --- |
| ![Reception](docs/screenshots/office.png) | ![Project workspace](docs/screenshots/project-office.jpg) |
| **Developer at work** | **Main hallway** |
| ![Developer at work](docs/screenshots/developer-desk.jpg) | ![Main hallway](docs/screenshots/hallway.jpg) |
| **Human resources** | **Break room** |
| ![Human resources](docs/screenshots/human-resources.jpg) | ![Break room](docs/screenshots/break-room.jpg) |
| **Equipment room** | **Building and car park** |
| ![Equipment room](docs/screenshots/equipment-room.jpg) | ![Building exterior](docs/screenshots/building-exterior.jpg) |

### Run your AI software company

| Individual worker and model selection | Project meeting |
| --- | --- |
| ![Worker panel](docs/screenshots/worker.png) | ![Meeting room](docs/screenshots/meeting.png) |
| **Office directory** | **Boss dashboard** |
| ![Directory](docs/screenshots/directory.jpg) | ![Boss dashboard](docs/screenshots/boss-dashboard.jpg) |
| **Company report** | **Project board** |
| ![Company report](docs/screenshots/company-report.jpg) | ![Project board](docs/screenshots/project-board.jpg) |
| **Autonomous director mode** | **Shared project memory** |
| ![Director mode](docs/screenshots/director-mode.jpg) | ![Project memory](docs/screenshots/project-memory.jpg) |

**Provider connections and office defaults**

![Provider settings](docs/screenshots/provider-settings.jpg)

## Development

The backend is written in Python and the 3D client uses Three.js and Rapier.

To rebuild the client:

```sh
cd source
npm install
node build.mjs
```

Local project data and conversations are not included in this repository. Keep your `office-data` folder private.

## Credits

Third-party asset credits and licence terms are listed in [LICENCES.txt](LICENCES.txt).
