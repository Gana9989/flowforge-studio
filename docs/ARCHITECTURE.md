# Engineering notes
## Core algorithm
Kahn's algorithm computes indegrees and queues zero-indegree vertices. Each processed vertex decrements its outgoing vertices' indegrees. A graph with unprocessed vertices has a cycle. Complexity: O(V + E), excluding node computations. Runtime outputs are JSON record arrays. Conditional handlers select one outgoing port and the executor propagates skips. Input validation prevents arbitrary node handlers from being selected.
## Database
The optional MySQL store uses parameterized statements and transactions. Workflows contain JSON graph definitions; workflow_versions track changes; executions and execution_steps track outputs/status/duration. Local mode uses serialized, atomically renamed JSON files. Neither mode is designed for untrusted public multi-user operation.
## UI test evidence
See tests/ui.spec.ts and screenshots; tests are deliberately against the actual entry point and not mock-only. The sample dataset's expected scores are computed, not hardcoded into display.
