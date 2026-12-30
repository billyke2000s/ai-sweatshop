# AI Sweatshop

**A walk-around 3D software studio for your real Codex and Claude Code agents.**

Hire AI colleagues, give them projects, watch them work, and let them collaborate in a first-person office on your own PC.

![AI Sweatshop — working project office](docs/screenshots/project-office.jpg)

## What's new in 8.28

- Autonomous project teams can plan, delegate development, hire specialist roles when needed, and request independent testing and review.
- Workers have individually saved model choices, with a separate ChatGPT fallback choice for Claude workers.
- Meetings can record decisions, responsible workers and follow-up actions.
- Project work can be isolated in Git working copies, reviewed and merged with the configured permissions.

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

## Installation

For Windows 10 and 11. The main branch contains the 8.28 source and built browser assets; the latest packaged release may be older.

1. For the newest source build, [download the main branch ZIP](../../archive/refs/heads/main.zip) and install Python 3.10 or newer. Alternatively, get **AI-Sweatshop.zip** from the [latest packaged release](../../releases/latest). Extract the ZIP into a normal folder such as Documents.
2. Double-click **Start.cmd**. The office opens in your browser. If Windows warns you, press **More info**, then **Run anyway**.
3. Leave the black window open. Closing it stops any jobs you started here.

The release comes with Python inside. If you use **Code**, **Download ZIP** instead, you need Python 3.10 or newer.
`index.html` on its own is the tour. Nothing in the tour is real.
**On your phone**: press M and tick **Let my phone in**. It shows an address to open on the same Wi-Fi. Windows may ask to allow it: private networks only. Anyone with that address can give your staff jobs. Untick it and the address stops working. It is off each time the office opens.

## Connect Claude and ChatGPT
Press M in the office. Under **Connected**, pick Claude or ChatGPT and press the Connect button. A black window opens, then your web browser asks you to sign in. The office notices by itself. **Send a test message** proves it works with one short real answer.
You can also double-click **Connect Claude.cmd** or **Connect Codex.cmd** in this folder.
Claude jobs run through Claude Code, which needs a paid Claude plan. Being signed in on the Claude website or in the app does not count here. If you have the Claude desktop app, the office can use the copy of Claude Code that comes with it.

## Working conditions
It opens as a sweatshop. For the clean office: Menu, Working conditions, Nice office. This only changes how it looks. Your real jobs run exactly the same.
Staff whose chats finished over two days ago sleep at their desks. The air horn in Equipment wakes the room.

## Talk instead of typing
Double-click **Add listening.cmd** once (about 700 MB, needs Python installed), then start the office again. **Say it** then types your words as you speak. It all happens on this PC. If it hears nothing, pick your microphone in the list under the box.

## Controls
WASD walk, Shift run, Space jump, mouse look, E use, Tab directory, M menu, B go to whoever has finished, Esc free the mouse.

- **Click or F**: punch or swing. Four quick clicks finish with a knockdown.
- **Hold the button, bare hands**: a flurry. Keep it up and they go down. Let go for the uppercut.
- **Hold right click, or G**: pick something up. Click throws it.
- **T**: put the whole office back.
- **Q**: put the bat away.

Fridges, lockers and desks are too heavy to lift. Grab one, then click to bring it down. Break a window, then jump at the gap to climb through.
Everything also puts itself back: screens and keyboards after about 7 seconds, the rest of a desk after 12, anything else within a minute. The damage bill is only for show. Wrecking the place never touches your files or stops a job.
Hands type only while a real job is running.

## Outside
The lobby has a way out to the car park and the street. The directory has a shortcut. The sweatshop has the old brick building. The nice office has a modern one with sliding glass doors. Bins and chairs can be thrown about, cars set off their alarms if you hit them, and HR will come out after you. To keep her at her desk, open the menu and untick **HR comes out of her office**.

Stand next to any car and press **E**. He picks the lock, then asks himself whether he is really going to steal it. That part is up to you.

If you go for it you can drive it round the car park and the street:

- **PC**: WASD, Space for the handbrake, H for the horn, E to get out
- **Controller**: right trigger gas, left trigger brake, left stick to steer, A handbrake, X horn, Y to get out
- **Phone**: arrows and pedals on the screen

A controller works on foot as well. Cars go back to their spaces when you press T, or by themselves after you have been indoors for a bit over a minute.

## First start
The office asks four things: its name, sweatshop or nice, your employee of the month, and who does the work. Skip any of it. Change it later from Menu, Your office.
The photo you pick is saved in `office-data` on this PC.

## What it does

- Discovers local Codex and Claude Code chats from the last 90 days and gives each a desk without changing the original chats.
- Lets you hire named workers, give them responsibilities, assign work and chat with them in the office.
- Lets colleagues discover each other, send messages, request assistance and delegate coding or review tasks through the collaboration system.
- In autonomous director mode, a project lead can coordinate development, hire specialists when necessary, and arrange testing before completing the project. The team respects configured limits and the available provider allowance.
- Uses separate Git working copies for concurrent development, with review and merge controls. Without Git, ordinary jobs take turns.
- Saves individual model preferences, displays job/provider status and supports switching providers when an allowance is exhausted.
- Records meeting decisions and follow-up work rather than treating meetings as purely decorative.
- Keeps visual office activity separate from actual file changes. Read-only, editing and command-running permissions are controlled separately.

AI answers and actual coding work use your own Codex or Claude allowance. Local interface rendering, stored messages and ordinary office interactions do not themselves require AI tokens.

## Changing your mind, and safety copies
- **Put it back**: open a worker, and under "Change your mind?" press the job. Its changes come out and anything done since stays. Press again to bring it back.
- **Safety copy**: Menu, Safety copy. It puts the whole office on a USB stick or another drive, in one file, and checks it reads back.

## What it cannot see
Chats on the ChatGPT or Claude websites, and cloud jobs. Only chats saved on this PC.

## Your data
Everything is kept in `office-data`: staff, pictures and separate copies. Do not share that folder. Delete it to start again, but bring in any waiting changes first.

## Changing it
Edit `source/src`, then in `source` run `npm install` and `node build.mjs`. The helper is `office.py`.

The coffee machine really is plugged in. Pull it away and the plug comes out, and a new one drops in a few seconds later.

The outside uses free models by other people. Credits are in LICENCES.txt, and seven models must stay credited if you share the office.

## What is plainer here
A few things in the original office could not be shared, so this copy has plain stand-ins for the bat, the mallet, the ramen, the football and the coffee machine. The punches and the car alarms are made in code.

Not made by or connected to xQc.
