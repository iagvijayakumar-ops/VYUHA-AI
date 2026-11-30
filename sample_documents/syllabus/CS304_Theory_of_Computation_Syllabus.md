# CS304: Theory of Computation — Official Course Syllabus

## Unit 1 — Finite Automata and Formal Languages
### Section: Unit 1 — Deterministic and Non-Deterministic Automata
A Deterministic Finite Automaton (DFA) is formally defined as a 5-tuple $M = (Q, \Sigma, \delta, q_0, F)$, where $Q$ is a finite set of states, $\Sigma$ is a finite input alphabet, $\delta: Q \times \Sigma \rightarrow Q$ is the transition function, $q_0 \in Q$ is the initial state, and $F \subseteq Q$ is the set of accepting states. A Non-Deterministic Finite Automaton (NFA) generalizes the transition function to $\delta: Q \times (\Sigma \cup \{\varepsilon\}) \rightarrow \mathcal{P}(Q)$. By the Rabin-Scott Subset Construction theorem, every NFA has an equivalent DFA recognizing the exact same regular language, though the DFA may require up to $2^{|Q|}$ states in the worst case.

## Unit 2 — Regular Expressions and Algebraic Laws
### Section: Unit 2 — Regular Expressions
Regular expressions provide an algebraic notation for describing regular languages over an alphabet $\Sigma$. The primitive regular expressions are $\emptyset$ (denoting the empty language), $\varepsilon$ (denoting the language containing only the empty string), and $a$ for each symbol $a \in \Sigma$. Compound regular expressions are inductively constructed using three fundamental operations: Union ($R_1 + R_2$ or $R_1 \cup R_2$), Concatenation ($R_1 \cdot R_2$), and Kleene Star ($R_1^*$), where $R^*$ denotes zero or more concatenations of strings from $R$. Operator precedence from highest to lowest is: Kleene Star ($*$), Concatenation ($\cdot$), and Union ($+$).

### Section: Unit 2 — Kleene's Theorem and Pumping Lemma
Kleene's Theorem establishes that a language is regular if and only if it can be described by a regular expression. Conversion from a regular expression to an $\varepsilon$-NFA is performed inductively via Thompson's Construction, which produces an automaton with at most $2k$ states for an expression of length $k$. Conversely, state elimination or Arden's Lemma ($X = AX + B \implies X = A^*B$ when $\varepsilon \notin A$) converts a finite automaton into an equivalent regular expression. The Pumping Lemma for regular languages states that for any regular language $L$, there exists a pumping length $p \ge 1$ such that any string $w \in L$ with $|w| \ge p$ can be decomposed as $w = xyz$ satisfying $|xy| \le p$, $|y| \ge 1$, and $xy^iz \in L$ for all $i \ge 0$.

## Unit 3 — Context-Free Grammars and Pushdown Automata
### Section: Unit 3 — Context-Free Grammars
A Context-Free Grammar (CFG) is a 4-tuple $G = (V, \Sigma, R, S)$ where $V$ is a finite set of variables (non-terminals), $\Sigma$ is a disjoint finite set of terminals, $R$ is a finite set of production rules of the form $A \rightarrow \alpha$ with $A \in V$ and $\alpha \in (V \cup \Sigma)^*$, and $S \in V$ is the start variable. Chomsky Normal Form (CNF) restricts every production to $A \rightarrow BC$ or $A \rightarrow a$ (plus $S \rightarrow \varepsilon$ if $\varepsilon \in L(G)$).
