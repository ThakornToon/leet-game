# Testing

Run the module and algorithm tests with Node 20 or later:

```sh
node --experimental-default-type=module --test tests/*.test.mjs
```

For browser smoke tests, serve the repository root:

```sh
python3 -m http.server 8765
```

Open `http://localhost:8765/tests/smoke.html`. The report updates as each
registered game mounts and available next, restart, randomize, and apply
buttons are clicked. If none are available, the first enabled non-auto game button is clicked. Wait for `done: true` and inspect `failures`.

The browser test checks mounting and sampled button interactions. It does
not verify every game answer or every possible interaction. The algorithm
tests compare selected core implementations with independent calculations.
