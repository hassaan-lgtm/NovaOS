# NovaOS Simulator (React + Vite)

    npm install
    npm run dev

Topics: Scheduling, Memory Management, Virtual Memory, Synchronization, **Deadlocks**, PCB, **Disk Scheduling** (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK + comparison).

Open the localhost URL, click **NovaOS** at the top, pick a topic, then a program.
Every program first opens an **input form**; press **Run simulation** to execute it
(use **Edit inputs** in the terminal to change values and re-run).

## Inputs available
- **Scheduling**: number of processes, arrival/burst/priority per process, time quantum (Round Robin)
- **Memory**: number of blocks + sizes, number of processes + requests; page size, page table, logical addresses
- **Virtual memory**: number of frames, reference string (🎲 random)
- **Synchronization**: buffer size + P/C sequence, philosophers/meals, threads/increments/interleaving
- **PCB**: number of processes with name/priority/memory, I/O requests, context-switch PIDs/registers

- **Disk scheduling**: total cylinders, initial head, request queue (🎲 random), direction, return-jump counting
- **Deadlocks**: processes with Allocation / Max (or Request) per resource A, B, C, available vector, request vector, recovery strategy, wait-for edges

## Deadlocks topic
- **Banker's Safety Check** - Need matrix, step-by-step safety algorithm, animated safe-sequence chips
- **Banker's Resource Request** - validates Request <= Need / Available, pretends to allocate, grants or denies
- **Deadlock Detection & Recovery** - finds deadlocked processes, optionally terminates victims until the deadlock clears
- **Wait-For Graph** - animated graph; circular wait is highlighted in red

## Disk scheduling animation
After each run the result shows a spinning platter with a moving read/write head, a live head-movement trace,
and stats (position, movement so far, requests served). Controls: play/pause, step forward/back, restart,
speed (0.25x-4x) and a scrub slider. "Compare All Algorithms" adds an animated bar chart.

## Adding inputs to a new program
Give the program a `fields` array in `src/data.js` (types: `number`, `text`, `list`, `select`, `table`)
and make `run(values)` use the validated values. Validation lives in `src/inputs.js`.
