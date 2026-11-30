# CS304 Lecture Notes: Regular Expressions & Finite Automata

## Section: Unit 2 — Regular Expressions Core Definitions
In formal language theory, regular expressions over an alphabet $\Sigma = \{0, 1\}$ define patterns of strings recognized by finite automata.
1. **Alternation / Union ($R_1 + R_2$)**: Matches any string that belongs to $L(R_1)$ or $L(R_2)$. Formally, $L(R_1 + R_2) = L(R_1) \cup L(R_2)$.
2. **Concatenation ($R_1 R_2$)**: Matches any string formed by taking a string $u \in L(R_1)$ followed immediately by a string $v \in L(R_2)$. Formally, $L(R_1 R_2) = \{uv \mid u \in L(R_1) \text{ and } v \in L(R_2)\}$.
3. **Kleene Closure ($R^*$)**: Matches the empty string $\varepsilon$ or any finite sequence of strings drawn from $L(R)$ concatenated together: $L(R^*) = \bigcup_{i \ge 0} L(R)^i$.
4. **Positive Closure ($R^+$)**: Defined as $R R^*$, matching one or more repetitions of strings from $L(R)$. Note that $\varepsilon \in L(R^+)$ if and only if $\varepsilon \in L(R)$.

## Section: Unit 2 — Algebraic Identities and Thompson's Construction
Key algebraic identities for regular expressions include:
- **Associativity**: $(R + S) + T = R + (S + T)$ and $(RS)T = R(ST)$.
- **Commutativity of Union**: $R + S = S + R$. Note that concatenation is NOT commutative ($RS \ne SR$ in general).
- **Identity Elements**: $R + \emptyset = R$ (union identity) and $R \varepsilon = \varepsilon R = R$ (concatenation identity).
- **Annihilator for Concatenation**: $R \emptyset = \emptyset R = \emptyset$.
- **Idempotence of Kleene Star**: $(R^*)^* = R^*$, and $\emptyset^* = \varepsilon$.
- **Distributivity**: $R(S + T) = RS + RT$ and $(S + T)R = SR + TR$.

**Worked Examples from Lecture**:
- The regular expression $(0 + 1)^*00(0 + 1)^*$ describes all binary strings containing at least one occurrence of the substring `00`.
- The regular expression $0^*10^*10^*$ describes all binary strings containing **exactly two** `1`s.
- The regular expression $(00 + 11)^*$ describes all even-length binary strings formed by pairs of identical adjacent bits (`00` or `11`).

**Thompson's Construction Step-by-Step**:
To convert a regular expression $R$ into an $\varepsilon$-NFA:
1. Create a base 2-state automaton for each literal symbol $a \in \Sigma$, $\varepsilon$, or $\emptyset$.
2. For union $R_1 + R_2$, introduce a new start state branching via $\varepsilon$-transitions to the start states of $N(R_1)$ and $N(R_2)$, and connect their accepting states via $\varepsilon$-transitions to a single new accepting state.
3. For concatenation $R_1 R_2$, connect the accepting state of $N(R_1)$ to the start state of $N(R_2)$ with an $\varepsilon$-transition.
4. For Kleene star $R_1^*$, add a new start state and new final state with an $\varepsilon$-bypass (for zero occurrences) and an $\varepsilon$-loop back from the old final state of $N(R_1)$ to the old start state of $N(R_1)$.
Every automaton produced by Thompson's Construction has **unique start and final states**, out-degree at most 2 per state, and in-degree at most 2 per state.
