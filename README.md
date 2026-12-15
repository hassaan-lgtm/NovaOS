# NovaOS Simulator

An interactive Operating Systems simulator with step-by-step output and animations

`React 18` • `Vite 5` • `JavaScript` • Semester Project (Operating Systems)

---

## About the Project

NovaOS Simulator is a browser-based desktop-style simulator that lets you **run and visualise core Operating Systems concepts** without writing any code. Pick a topic, choose a program, enter your own inputs (or generate random ones) and watch the algorithm execute with a detailed, readable terminal output.

It was built as a semester project for the Operating Systems course and covers CPU scheduling, memory management, virtual memory, synchronization, deadlocks, process control blocks and disk scheduling.

## Key Features

- **7 OS topics, 40+ programs** - every classic algorithm taught in an OS course in one place.
- **Fully editable inputs** - every program opens an input form first; edit values and re-run using *Edit inputs*.
- **Input validation** - clear error messages for out-of-range, non-integer or inconsistent values.
- **Random input generator** - one click to generate valid test data for lists and tables.
- **Step-by-step terminal output** - headings, success and warning lines are colour-coded for easy reading.
- **Animated disk scheduling** - spinning platter, moving read/write head, live trace and playback controls.
- **Compare modes** - compare all page-replacement policies and all disk algorithms side by side.
- **No backend** - everything runs in the browser; the simulation logic lives in plain JavaScript modules.

## Topics and Programs

| Topic | Programs included |
|---|---|
| **Scheduling** | FCFS, SJF (Non-preemptive), SRTF (Preemptive SJF), Priority (Non-preemptive), Priority (Preemptive), Round Robin with custom time quantum - with Gantt charts |
| **Memory Management** | First Fit, Next Fit, Best Fit, Worst Fit, Paging Address Translation (page table + logical addresses) |
| **Virtual Memory** | FIFO, LRU, Optimal, MRU, LFU, Second Chance (Clock), Compare All Policies (faults and hit ratio) |
| **Synchronization** | Producer-Consumer (semaphores), Dining Philosophers, Race Condition (no lock), Mutex Counter (fixed) |
| **Deadlocks** | Banker's Safety Check, Banker's Resource Request, Deadlock Detection and Recovery, Wait-For Graph |
| **PCB** | Create Processes and View PCB, State Transitions, Context Switch |
| **Disk Scheduling** | FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK, Compare All Algorithms |

## Inputs Available

| Topic | Configurable inputs |
|---|---|
| **Scheduling** | Number of processes; arrival, burst and priority per process; time quantum (Round Robin) |
| **Memory** | Number of blocks and sizes; number of processes and requests; page size, page table, logical addresses |
| **Virtual Memory** | Number of frames; reference string (random generator available) |
| **Synchronization** | Buffer size and P/C sequence; philosophers and meals; threads, increments and interleaving |
| **PCB** | Number of processes with name, priority and memory; I/O requests; context-switch PIDs and registers |
| **Deadlocks** | Allocation and Max (or Request) per resource A, B, C; available vector; request vector; recovery strategy; wait-for edges |
| **Disk Scheduling** | Total cylinders, initial head, request queue, direction, return-jump counting |

### Deadlocks Topic in Detail

- **Banker's Safety Check** - Need matrix, step-by-step safety algorithm and animated safe-sequence chips.
- **Banker's Resource Request** - validates `Request <= Need` and `Request <= Available`, pretends to allocate, then grants or denies.
- **Deadlock Detection and Recovery** - finds deadlocked processes and optionally terminates victims until the deadlock clears.
- **Wait-For Graph** - animated graph where the circular wait is highlighted in red.

### Disk Scheduling Animation

After each run, the result shows a spinning platter with a moving read/write head, a live head-movement trace and statistics (current position, movement so far, requests served).

- **Controls:** play / pause, step forward / back, restart, speed (0.25x to 4x) and a scrub slider.
- **Compare All Algorithms** adds an animated bar chart of total seek distance.

## Tech Stack

| Technology | Purpose |
|---|---|
| **React 18** | UI components, state and animations |
| **Vite 5** | Fast dev server and production build tool |
| **JavaScript (ES Modules)** | Simulation logic for every algorithm |
| **CSS** | Custom styling (`App.css`) - no UI framework required |

## Project Structure

```
novaos/
|-- index.html        # HTML entry point
|-- package.json      # Dependencies and scripts
|-- vite.config.js    # Vite + React plugin config
`-- src/
    |-- main.jsx      # React bootstrap
    |-- App.jsx       # UI: topics, input forms, terminal, animations
    |-- App.css       # Styling
    |-- data.js       # Topic registry + scheduling, memory, sync, PCB logic
    |-- deadlock.js   # Deadlock programs (Banker, detection, wait-for graph)
    |-- disk.js       # Disk scheduling algorithms + comparison
    `-- inputs.js     # Input defaults, random values and validation
```

## Getting Started

### Prerequisites

- Node.js 18 or newer (`node -v` to check)
- npm (comes with Node.js)

### Installation

```bash
git clone <your-repository-url>
cd novaos
npm install
npm run dev
```

Open the localhost URL shown in the terminal (usually http://localhost:5173).

### Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Create an optimised production build in `dist/` |
| `npm run preview` | Preview the production build locally |

## How to Use

1. Open the app and click **NovaOS** at the top.
2. Select a topic (for example *Disk Scheduling*).
3. Choose a program (for example *SCAN*).
4. Fill in the input form, or use the random option, then press **Run simulation**.
5. Read the output in the terminal. Use **Edit inputs** to change values and run again.

## Adding a New Program

Give the program a `fields` array in `src/data.js` and make `run(values)` use the validated values. Supported field types are `number`, `text`, `list`, `select` and `table`. Validation lives in `src/inputs.js`.

## Learning Outcomes

- Understand how CPU schedulers choose processes and how Gantt charts are built.
- Compare contiguous allocation strategies and see fragmentation in action.
- Trace page replacement policies and compare fault counts and hit ratios.
- Observe race conditions and see how semaphores and mutexes fix them.
- Apply Banker's algorithm and detect or recover from deadlocks.
- Visualise disk head movement and compare seek times across algorithms.

## Author

**Hassaan** - BS Software Engineering student, Rawalpindi, Pakistan

Email: hassaan.osf@gmail.com

## License

This project was created for educational purposes as part of an Operating Systems course. Feel free to fork it and use it for learning.
