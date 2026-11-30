# CS304 Lecture Notes: Unit 3 — Pushdown Automata and Context-Free Grammars

## Section: Unit 3 — Pushdown Automata Formal Definition
A Pushdown Automaton (PDA) is a finite automaton equipped with an unbounded stack memory. Formally defined as a 7-tuple $M = (Q, \Sigma, \Gamma, \delta, q_0, Z_0, F)$, where:
1. $Q$ is a finite set of states.
2. $\Sigma$ is the input alphabet.
3. $\Gamma$ is the stack alphabet.
4. $\delta: Q \times (\Sigma \cup \{\varepsilon\}) \times \Gamma \rightarrow \mathcal{P}(Q \times \Gamma^*)$ is the transition function.
5. $q_0 \in Q$ is the start state.
6. $Z_0 \in \Gamma$ is the initial stack symbol.
7. $F \subseteq Q$ is the set of accepting states.

## Section: Unit 3 — Deterministic vs Non-Deterministic PDAs
Unlike finite automata where DFA and NFA possess identical language recognition power, Non-Deterministic Pushdown Automata (NPDA) are strictly more powerful than Deterministic Pushdown Automata (DPDA). NPDAs recognize the entire class of Context-Free Languages (CFLs), whereas DPDAs recognize proper subclasses such as deterministic context-free languages (used in programming language syntax parsing).
