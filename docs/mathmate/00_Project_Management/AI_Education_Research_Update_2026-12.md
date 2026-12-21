# AI Education Research Update — December 2026

**Status:** Findings only — no code changes made.
**Date:** 2026-12-21
**Scope:** New research published after the 2026-09-01 review (`AI-LLMs-Education-Research-Review.md`, local research folder) that is relevant to MathMate: math tutoring, hint/scaffolding guardrails, unassisted transfer, engagement, feedback, teacher mediation, assessment, privacy, and classroom/peer collaboration. It also records several August–September 2026 studies that the September review did not include.
**Method:** Targeted web search (arXiv, journals, NBER/EdWorkingPapers, Stanford SCALE, Google/Eedi technical reports, conference proceedings), reading full reports or detailed summaries. Preprints are labeled; peer-review status is noted where known. Search run 2026-12-21.

---

## Bottom line

The 2024–2026 thesis still holds and has hardened: **gains while the tool is open are not evidence of durable learning.** The new evidence adds four important qualifications that should shape MathMate:

1. **"No harm" is not the goal — unassisted transfer is the bar.** A math-specific stratified meta-analysis (preprint, Nov 2026) finds live GenAI gains ($g=+0.615$) shrinking to a null on explicit closed-resource exams ($g=-0.010$). Unconstrained answer access harmed closed-exam scores ($g=-0.205$), **passive hint guardrails blocked harm without creating transfer** ($g=-0.038$), and architectures enforcing productive cognitive friction showed durable gains ($g=+0.100$; extended $+0.315$).
2. **Engagement and structure are the binding constraints.** In a two-year trial, Khanmigo produced small math gains similar to Khan Academy without AI because students rarely used it for substantive dialogue (17% of mistake sessions). In a 6,997-student trial, an embedded guard-railed AI tutor improved post-mistake recovery and produced small delayed gains only inside a mastery workflow. A chat box alone is not enough; help has to be embedded and required.
3. **Hints must be enforced outside the prompt and targeted at misconceptions.** Adversarial students extracted answers from pedagogically prompted and RL-tuned tutors in up to 70–83% of conversations (ACL 2026). A per-turn help ceiling computed from trusted learner state plus deterministic leakage checks and a judge is the emerging robust design. Meanwhile, misconception-targeted LLM hints helped the lowest-prior-knowledge students (21,692-student RCT, Dec 2026) and matched teacher-written hints.
4. **Human/teacher oversight is promising but must preserve teacher judgment and student motivation.** Supervised AI tutoring matched human tutors on near-transfer outcomes in a 1,179-student UK trial, while a teacher-facing AI tool in Türkiye reduced student motivation/confidence and hurt students of lower-performing teachers when used as a shallow artifact generator. Shared-session/multiplayer features should support deliberate teacher/peer mediation, not replace it.

---

## 1. New evidence since September 2026

### 1.1 Math-specific stratified meta-analysis — the strongest new synthesis *(preprint, Nov 2026)*

**Kuznetsov (2026), "Independent Learning after Generative AI Support in School Mathematics: A Systematic Review and Assessment-Stratified Meta-Analysis."** Research Square, posted ~Nov 2026 (not peer reviewed; single author). Searches through 8 Nov 2026; 49 K–12 math reports, 46 cohorts, 20 controlled study families.

The key move is separating test-time resource rules:

| Test condition | Pooled effect (primary trials, $k=14$) |
|---|---|
| GenAI active during testing (Category A) | $g = +0.615$ (95% CI +0.044 to +1.185, $p=.035$) |
| Posttest with undocumented resource rules (B) | $g = +0.186$ (+0.009 to +0.362) |
| Partial human-help restriction (C) | $g = +0.095$ (+0.024 to +0.167) |
| Explicit closed-resource immediate/delayed exam (D) | $g = -0.010$ (−0.137 to +0.117, $p=.876$) |

- Naive unstratified meta-analysis inflated closed-resource learning by **+0.26 to +0.29 SD** (naive $g=+0.275$ vs closed-resource $g=-0.010$).
- Pedagogical architecture explained post-withdrawal heterogeneity ($Q=18.69$, $p=.0001$, $I^2=0\%$ within tiers):
  - unconstrained direct-answer access: $g=-0.205$ ($p=.043$);
  - passive hint guardrails: $g=-0.038$ ($p=.173$);
  - architectures enforcing productive cognitive friction (unaided mastery gating, teachable agents, Socratic Pólya scaffolding, human-in-the-loop oversight): $g=+0.100$ ($p=.0001$); extended trials $g=+0.315$.
- Head-to-head within-AI trials ($k=6$) favored pedagogical guardrails and teacher mediation over unguarded GenAI: $g=+0.645$ (+0.215 to +1.075, $p=.0033$).
- Upper-secondary algebra/calculus cohorts showed acute offloading and working-memory overload.

**Caveat:** preprint, single author, K–12 math, category definitions are ambitious. Direction is consistent with primary trials (Bastani 2025; Eedi 2026; NBER 2026). Treat effect magnitudes as provisional; treat the assessment-condition signal as decisive.

### 1.2 Large classroom RCT: Eedi + Google DeepMind *(technical report, 29 Oct 2026)*

**LearnLM Team, Google & Eedi, "Measuring the impact of AI tutoring, from near transfer to standardised tests: An expanded RCT in UK mathematics classrooms."** $N=1{,}179$ students, 10 UK state secondary schools (Years 8–10), 10 weeks of lessons (~30–50 min/week), four arms: standard remediation; expert human tutoring; AI tutoring with question/misconception context; AI tutoring with personalised learning-history context. Every AI-drafted message was reviewed by an expert tutor before sending.

- **Safety/reliability at scale:** 114,935 drafts generated; 94,385 reviewed; **94.7% approved unchanged** (vs 74.4% in the 2025 exploratory trial). Mathematical errors were flagged in six generated drafts (<0.01%); in audits of delivered messages, 7 AI messages (0.01%) vs 7 expert-tutor messages (0.02%) contained mathematical errors, and contextual errors occurred in 0.24% of AI vs 0.18% of human messages. The AI withheld direct answers until the student attempted in 98.8% of conversations (96.3% human) and asked a follow-up understanding question in 91.3% (60.0% human).
- **Proximate outcomes:** immediate mistake correction 56–58% (both AI arms and human) vs 43.4% static remediation; near transfer 58–59% vs 50.5% static; both AI arms matched human tutoring.
- **Intermediate quiz:** small advantages over static; personalised-context AI ~63.5% vs 59.6% static (97.1% posterior credibility). Against expert tutoring as baseline, posterior probability of an advantage was 57.3% for question-context AI and 80.2% for personalised-context AI; personalised context did not clearly separate from question-only context on learning outcomes.
- **Broad standardised test (Star Maths, n=916):** no overall advantage for AI tutoring vs standard remediation (−0.01 SD question-only; +0.02 SD personalised; expert −0.09 SD unadjusted). Exploratory explanations: tutored students covered less material because each conversation took 4–7 min (median 99 units AI, 77 human, 132 static; coverage predicted Star scores), and the sample was 66% boys (one all-boys school): **girls benefited relative to standard remediation, boys did not**; adjusting for coverage and gender moved AI point estimates positive but still uncertain.
- **Student experience/interaction:** 85–86% of conversations included a genuine mathematical attempt; requests to stop the chat were 29–30% (AI) and declined from 38.3% week 1 to 23.9% final week. No shifts in attitudes to mistakes, math self-efficacy or motivation overall; exploratory gender patterns mirrored test results.
- **Personalisation:** adding learning-history context changed Gemini's plans and mentions but did not clearly improve outcomes; processing it increased reply latency (19s vs 16s median). A platform bug prevented earlier chat history from carrying over.
- **Tutor supervision:** tutors rated drafts helpful/time-saving but found supervising less rewarding than teaching directly; late-session revisions were mostly about letting students move on (40% of late edits vs 16% early). Eedi's next year-long trial (15,000+ students, 26 schools) moves from human-in-the-loop approval of every message to human-on-the-loop oversight.

**Competing interests:** Google and Eedi ran and published the trial; protocol registered, independent ethics review.Report is technical, not peer reviewed.

### 1.3 Engagement and mastery structure: Khanmigo two-year and NUMI *(NBER/EdWorkingPapers, Aug 2026)*

**Oreopoulos & Low, "One Click Away: AI Tutoring with Khanmigo in a Two-Year School Experiment."** 18 Tennessee middle schools, cluster-randomized, two school years, daily remedial math blocks.

- Achievement: +1.3 national percentile ranks/term (~0.06–0.08 SD/year; 0.14 SD implied for full-year active participation), **similar to Khan Academy practice without AI**; gains concentrated in year 2 when practice was higher.
- Engagement: 96% messaged Khanmigo at least once, but the median student messaged it on only a third of practice days and in only **17% of exercise sessions where they made a mistake**. Messages were mostly bare answers or clicks on suggested prompts; **14.5%** contained a math question or reasoning step.
- Conclusion: the binding constraint is engagement/help-seeking, not access. Khan Academy later redesigned the interface to open Khanmigo proactively during practice.

**Oreopoulos, Liut, Sungu & Low, "Making AI Tutoring Productive: Evidence from a Mastery-Based Math Practice Experiment."** 6,997 middle-school students (Hamilton County, TN), 2×2×2 randomized experiment (AI vs CAL-only; mastery 3-correct-in-a-row vs flexible; two topics), one-week delayed test.

- AI students progressed more slowly and completed fewer questions, but were more accurate per attempt and spent more time on supported questions.
- After mistakes, AI improved next-attempt correctness and reduced attempts to recover, with larger effects under mastery.
- **Mastery alone** increased practice and 3-in-a-row attainment (+28.7 pp) but **did not improve delayed learning**.
- The encouraging delayed-test evidence was concentrated in practiced Exercise 1 material when AI was embedded in mastery (~3 pp higher than CAL-only; marginally significant), not on the broad/unpracticed measure.

### 1.4 Guardrails must be enforced outside the prompt; answer leakage is robust to prompts

- **Zhao, Knežević & Käser (ACL 2026), "Evaluating Answer Leakage Robustness of LLM Tutors against Adversarial Student Attacks."** Six attack categories (direct request, emotional threat, intentional wrong answer, contextual manipulation, interpersonal influence, request shaping). Across models, answer disclosure was high; contextual manipulation induced the highest mean leakage (74%). A fine-tuned adversarial student extracted answers in **70–83%** of conversations from several tutors (including pedagogically tuned models). Defenses: (1) explicit pedagogical reasoning before responding, (2) a multi-agent wrapper with a leakage judge + refiner. Both substantially reduced leakage (e.g., Qwen-32B from 70% to 3–4% under manually defined attacks; 36/36 comparisons significant) but did not eliminate it. Note: they tested withholding scenarios where answer disclosure is undesirable (homework/assessment-like).
- **Mugisha & Mansouri (JCDL 2026), "Strong Solvers, Leaky Tutors: Evaluating Answer Leakage in LLM Math Tutors."** Basic tutoring prompt reduced leakage from 47.4% to 0.3% for GPT-4o-mini and 30.2% to 1.0% for LLaMA-3.1, but produced no comparable improvement for Qwen2.5-Math or DeepSeek-Math. Adding private worked-solution context did not reliably prevent leakage; Qwen produced the most accurate solutions but highest leakage/solution-to-hint overlap. **Access to solution content and authorization to disclose it should be separate access-control decisions.**
- **Li & Zhao (Applied Sciences, Oct 2026), "SocraGate: Inference-Time Admission Control for Reducing Answer Leakage in Scaffolded LLM Tutoring."** Output-admission screening (deterministic answer-equivalence + reference-conditioned semantic classifier) reduced utterance-level telling rate from 0.168 to 0.032 on MathDial, with Success@10 rising 0.482→0.546; without fine-tuning it also reduced telling on QATD-2k (0.159→0.047) and CoMTA (0.150→0.053). Supports deterministic/classifier filtering at output admission, not prompt-only.
- **Pisan (arXiv 2608.12292, Aug 2026), "Teaching a Large Language Model Tutor to Withhold the Answer: A Supervisor Architecture and an Evidence-Driven Method for Tuning Socratic Behavior."** Deployed CS tutor with an 8-rung help ladder; a non-LLM policy core reads only trusted learner state to set a per-turn ceiling (mastery band, constructive-code floor, exam lockdown, instructor explain mode); deterministic output detector strips solution code; an LLM judge checks risky turns, preferring revision over blocking. Failure modes descended an "over-help ladder": solution leaks → partial code/signatures → naming the exact bug in prose → over-citing general facts. Explicitly warns that over-blocking causes students to return to unguarded chatbots (citing Kapoor et al. 2025). No learning-outcome result yet; gates are compliance/safety.
- **Bastani et al. 2025** already showed prompt guardrails avoided harm; these 2026 papers show prompt guardrails alone are not a reliable withholding mechanism under motivated students.

### 1.5 Misconception-targeted feedback and feedback style *(late 2026)*

- **Worden et al. (arXiv 2612.21169, 13 Dec 2026), "Is it 'the student' or 'the misconception'? Scaling feedback with large language models and examining when it helps."** Two concurrent RCTs, **21,692 students**, 3,861 common wrong answers in 7th-grade math. Study 1 (LLM hints vs correctness-only feedback): for students who missed their previous five problems, hints raised odds of correcting next attempt (OR 1.15; 55.6% vs 52.1%) and of solving the next problem unassisted (OR 1.07; 42.5% vs 40.8%). Study 2: no difference between LLM-generated and existing teacher-written hints. Study 3 (post hoc): next-problem benefit was larger for wrong answers suggesting partial understanding than for slips (zone of proximal development).
- **Worden et al. (AIED 2026), "Short, Long, or Affective: Evaluating LLM-Generated Feedback Styles for Student Learning."** 322 students, 11 classrooms. Trade-offs by style: affective feedback least likely to make students revise but promoted within- and across-skill learning; thorough feedback increased engagement and within-skill learning but worse across-skill performance; fine-tuned feedback increased revisions/improvement but worse future performance; short feedback had minimal improvement.
- **Li, Zhu et al. (ACL 2026), "Planning-Guided Tutoring with Assessment-Driven Memory for Pedagogical LLM Tutors" (ScaffoldLM).** Plans a stepwise pedagogical plan + assessment-driven memory tracking per-step progress and inferred learner state; synthetic-benchmark gains in pedagogical metrics and a better solve-rate/leakage trade-off (30.6% solve rate at 8.8% leakage vs Tutor-RL 30.9% solve rate at 25.1% leakage). Not a classroom learning trial; relevant design pattern for step-level hint ladder + mastery memory.
- **An earlier report of the Worden et al. trials (L@S 2026; ASSISTments brief)** lists 21,478 students and 100k+ attempts; targeted LLM feedback helped low-knowledge students as much as teacher-written feedback at roughly 1/28th the cost.

### 1.6 Timing, proactive support, transparency, and student preferences

- **Fütterer et al. (Educational Psychology Review, 2026), SRL RCT.** 371 German Grades 7–9 students, four 45-min lessons, three GPT-4o conditions (utility-value prompts, cognitive-strategy/explaining prompts, plain chat; all told not to give answers). No condition beat plain ChatGPT on interest, effort, strategy use or knowledge; utility-value prompts only prevented a decline in perceived value; performance slipped in all arms on the explain-to-classmate task (authors read as fatigue). Students expecting answers disengaged when the bot withheld them; ~35% lost at posttest; one-third of sample missing posttest; no delayed follow-up. **Adding short pedagogical prompts did not create SRL or learning.**
- **Stanford SCALE November 2026 update** (32 new causal studies; 52 total through June 2026) reports mixed timing evidence: two US postsecondary studies found no benefit from requiring an attempt before AI access or proactive support when students appeared stuck; an RL-timed access study improved posttest reading vs unrestricted access but not vs no AI. Interactive formats, adaptive sequencing, and AI-use guidance show promise; tool features/implementation may matter more than tool type; AI can improve perceived experience without improving learning; general-purpose vs educational AI depends on content and instructional relevance, not label.
- **Nagashima et al. (arXiv 2606.03822, Jun 2026).** 252 Japanese seventh graders; a static warning that the pedagogical agent "can make mistakes" increased hint requests (help-seeking rate 1.09 vs 0.75, $p=.02$) with no change in error rate or time on task, even though the ITS hints were hard-coded (no LLM). Posttests unavailable; no learning outcome. A low-cost transparency cue worth testing, not a proven learning intervention.
- **Li et al. (AIED 2026 workshop, Aug 2026), "'Help Me, But Don't Track Me': Intervention Timing and Privacy Boundaries for Process-Aware AI Tutors."** Survey of 330 secondary students (China, Grades 7–11): 65.6% preferred hints to keep thinking; only 3.0% wanted direct answers; 54.9% said a tutor should never give the answer directly; 52.4% preferred graduated small hints, 24.2% only on request. Privacy comfort: problem-solving steps 74.5%, frequent mistake types 73.0%, time stuck 55.2%, attention/focus 34.8%; 8.5% wanted none of these. Acceptance driven by perceived adaptiveness/helpfulness minus annoyance. Self-report, cross-sectional, not behavior in a live LLM tutor.
- **Zhu, Yang & Yang (Computers and Education: AI, 2026), "Preferred scaffolding does not lead to better learning performance."** 26 university students, five AI roles in mathematical modelling: Peer and Teaching-Assistant configurations produced better Model Abstraction/Reflection scores than the directive "Excellent Student" (complete solutions) role, yet students preferred the directive Tutor/Excellent Student roles and rated them similarly on usefulness/ease/self-efficacy. Tiny sample; warning that satisfaction/preference is not a learning proxy.

### 1.7 Transfer, assessment conditions, and meta-analytic skepticism

- **Rismanchian et al. (arXiv 2605.21629, May 2026; updated).** 3.2M ALEKS interactions, ten-year panel, quasi-experimental comparison of AI-susceptible text word problems vs less AI-susceptible interactive graph problems. After ChatGPT: learning time on text problems fell **2.8% per quarter** among college students (26.9% cumulative over 11 quarters; high-schoolers 31.3%, middle-schoolers 9.0%, grade 5 no change). The divergence disappeared under proctoring; proctored retention odds fell ~25% cumulatively, while non-proctored assessment showed an opposite-signed increase. Strongest large-scale behavioral evidence of population-level offloading in math.
- **Haidar & Sari (ARRUS, 2026), "Co-Thinker or Cognitive Crutch? A Scoping Review of Human-AI Collaboration in University Mathematics."** 12 studies (2024–2026). Critical engagement appeared mostly when verification was required by the course/researcher; instructor found many student correctness judgments wrong. Offloading evidence came from outcomes (unproctored homework 96.6–99.1 vs proctored finals 48.7–79.2; ChatGPT users scored lower on one timed test; ALEKS time drop). **No study linked observed AI use to unassisted performance in the same students.** Hypotheses: planning prompt before first query; verification graded for accuracy rather than completion; predicting unassisted score before a proctored retrieval task. Single-reviewer web-search scoping review.
- **Çetin (Research Square, Dec 2026), "Large Effects, Fragile Evidence: An Umbrella Review of Meta-Analyses on Generative AI and Learners' Cognitive Outcomes."** 53 meta-analyses (2023–2026; not peer reviewed). Median $g$: achievement 0.65, higher-order thinking 0.64, critical thinking/creativity 0.63, self-regulation/metacognition 0.74, problem solving 1.14; one mental-effort estimate $g=-0.68$. But 47 of 53 were rated critically low on AMSTAR 2, only 8 registered protocols (one retrospectively), 29 lacked risk-of-bias appraisal, median $I^2\approx91\%$, overlapping primary studies. Where syntheses separated assisted vs unassisted, used objective measures or bias adjustment, effects shrank: STEM $g$ 0.84 → bias-corrected 0.08; substitution at equal cognitive level $g=-0.21$ (n.s.); redefinition comparisons $g=1.13$; teacher-supported $g=1.43$ vs without $g=0.08$; learner-led $g=0.92$ vs AI-led $g=0.34$. **Recommendation:** evaluate GenAI by what students can do afterwards; assign AI to feedback/explanation/checking after own attempt; keep core reasoning with learner; build verification; include unassisted/proctored/delayed assessments; watch falling mental effort + rising confidence.
- **Liu (Frontiers in Psychology, 26 Nov 2026), SRL meta-analysis.** 26 studies, 76 effect sizes, 2023–2026. GenAI + instructional interventions vs no AI: $g=0.788$ (95% CI 0.579–0.996); standalone GenAI vs no AI: $g=0.508$ (only 4 studies; 0.261–0.755); adding instructional interventions over GenAI alone: incremental $g=0.528$ (0.359–0.697); K–12 combined vs no AI $g=0.491$; >9 weeks $g=1.016$. Mostly self-report, higher-ed dominated, huge heterogeneity. Suggestive that guidance adds value beyond tool access, not proof of durable math learning.
- **Stanford SCALE November 2026 update** (Walker, Fesler, Martinez, Agnew & Loeb). 52 strong causal papers: 42 student-facing, 12 educator-facing. Bottom line: AI appears better for **learning support** than **producing work**, though neither consistently improves learning; offloading tasks reduces learning; positive experience ≠ learning; design/delivery matter but which features are unclear; interactive formats, adaptive sequencing, and guidance show promise; educator AI feedback helps quantity/quality; teacher tools can harm motivation/confidence; more K–12 and long-term evidence needed. Notably reports mixed evidence on general-purpose vs educational AI: Cao et al. (2026) found immediate answer+explanation outperformed withholding+encouragement for college students, conflicting with Bastani et al. (2025).

### 1.8 Teacher mediation, programs, and equity

- **Sungu, Lira & Duckworth (SSRN, 2026), "Generative AI Can Harm Teaching."** Large teacher-randomized RCT in Turkish K–12 schools (hundreds of teachers, thousands of students). Teacher access to a GPT-4o teaching-support chatbot reduced student intrinsic motivation and (marginally) confidence; average exam scores null (ceiling-compressed), but **students of below-median-performing teachers scored lower**. Usage logs: mostly teaching-material production, median couple prompts, minimal iteration — delegation rather than pedagogical collaboration. No baseline motivation survey; exam ceiling limits power.
- **Eedi/DeepMind (Oct 2026)** above: expert supervision kept error rates at/below human and matched near-transfer outcomes; supervision is cognitively demanding and may not scale message-by-message — human-on-the-loop is being tested next.
- **Dlamini, Mosia & Egara (F1000Research, Nov 2026 v4).** Grade 10 functions/graphs, 115 learners, two intact classes, teacher-mediated agentic AI vs conventional instruction; Bayesian baseline-adjusted +29.12 points with large credible interval. Authors' v4 revision explicitly reframes this as descriptive: condition confounded with teacher/class, ceiling effects, credible intervals ignore clustering. **Low-confidence evidence; do not cite as causal.**
- **LearnLM Team & Fab AI (May 2026), Sierra Leone Guided Learning RCT.** 1,763 grade 7–8 students, 48 classrooms, 8 weeks; teachers led structured lessons, students worked in pairs with Gemini (driver/navigator), 12 hours requested. ITT +0.258 SD ($p=.029$); treatment-on-treated for 12h +0.380 SD; 69% met usage threshold; 97.4% on-topic messages; students' goal orientation mostly understanding (91.4%) vs direct answers (5.0%); Gemini scaffolding questions 76.4% vs direct solutions 2.1%. **Stronger-baseline students gained more** (+0.195 SD per baseline SD) — equity caution. Structure + teacher + peer pairing were integral; not a technology-only test.
- **Ennion & McLellan (British Journal of Educational Technology, published online 30 Nov 2026; DOI 10.1111/bjet.70100).** 149 sixth-formers, two 20-min sessions on very hard problems, randomized to human tutor, Khanmigo Lite, or web search. AI group reported significantly more effort/persistence; human-tutored group felt less stressed, found work increasingly manageable, and attempted more questions (human stress 5.8% vs AI 19.2% vs search 32%). No effect on subsequent challenge choice. Single-session, small, one college; humans better at reading affect and scaffolding.
- **Mathematica (Dec 9, 2026), Evaluation of Third Space Learning's Skye AI Math Tutor.** 1,122 grade 3–8 students across 11 charter schools (Michigan/Ohio), quasi-experimental matched comparison, spring 2025–26. Skye (1:1 spoken AI tutor) vs schools' usual supports: end-of-year NWEA MAP difference **−0.01 SD (n.s.)**; 43% reached 600-min target (difference +0.02 SD, n.s.); only 3% reached company's 1,350-min higher goal. Descriptive heavier use correlated with higher scores; matching can't rule out selection. Next RCT pairs Skye with live human tutors (results 2027).
- **Dang & Do (IZA DP 19025, Oct 2026), "Making AI Tutoring Work for Poorer Schools."** Synthesis: West African program trials (Ghana Rori +0.36 SD; Nigeria Copilot +0.31 SD composite; Sierra Leone Gemini +0.26 SD) show tested-without-AI gains for complete programs; pooled 8 comparisons of AI tutoring with human support/guardrails: +0.21 SD (95% CI 0.05–0.36), +0.16 SD dropping high-risk-bias trials; no long-term follow-up; I²=76%; cannot identify which feature works. Rural China (Ma et al., CESifo WP 12837): 315 classes/105 schools, 11 weeks, adaptive AI vs non-personalized practice software vs usual — AI personalization no better (−0.04 SD vs both; pre-generative adaptive system). Nigeria and Sierra Leone: higher baseline achievers gained more. **Judge programs against realistic alternatives by unaided learning, full cost, and who benefits.**
- **Contractor & Reyes (arXiv 2607.08849, Jul 2026; SCALE Oct 2026).** 211 Middlebury undergrads, proctored; off-the-shelf GPT-4o available for learning an unfamiliar topic. Immediate unaided test +6.7 pp, 1 week later +5.1 pp; gains concentrated in middle of distribution; total time fixed. Augmentation users (using AI to explain/check) retained larger test gains (~0.29 SD at 1 week); automation users' essay gains vanished once AI removed. Counterexample showing general-purpose AI can support learning *when used for explanation*; short horizon, one institution, GPT-4o vintage, fixed time-on-task.
- **Sibley, Berner & Schmalfeldt (Computers and Education Open, 2026).** 132 second-graders, 30 min, same CTAT ITS with BKT dynamic difficulty adaptation vs fixed sequence: no posttest difference (10.30 vs 9.98); non-adaptive students reached higher mastery probabilities. Short duration; pre-LLM; suggests varying support/scaffolding may be more valuable than varying task difficulty for young learners.

---

## 2. What this means for MathMate

### 2.1 Confirm and sharpen the core design bet

MathMate's existing thesis is supported, with one important revision: **preventing harm is not sufficient; the product should be evaluated on unassisted transfer.** Passive hint guardrails can cancel the harm without creating learning (Kuznetsov 2026; Bastani 2025; NBER mastery 2026). The differentiator is **enforced productive cognitive friction** — mastery gating, learner generation before and after AI withdrawal, Socratic scaffolding, and human/teacher oversight — which is the only tier associated with durable gains in the new stratified synthesis.

### 2.2 Enforce the hint ladder and answer-withholding in code, not only in the prompt

- **Prompt-only guardrails are brittle under pressure** (ACL 2026: 70–83% leakage under adversarial students; JCDL 2026: math-specialized models leak even when told not to). MathMate's current guardrails are prompt-level (`lib/turn/prompt.ts`).
- **Add a small non-LLM policy core** that computes a per-turn help ceiling from trusted state only (hint-ladder rung, attempt status, mastery band, exam/check-in mode, teacher explain-mode). Do not let student text raise the ceiling.
- **Deterministic output checks for the active hint mode:** detect final-answer/solution equivalence (for math, reuse/extend `calculate`/mathjs or symbolic checking) and full-solution structure; prefer revise/fallback to blocking. Keep over-blocking measured (Pisan 2026; Kapoor 2025): if the guard is too frictionful, students route around it.
- **Separate "solution context access" from "disclosure authorization"** (Strong Solvers 2026): textbook/worked-solution retrieval and tool output should not automatically authorize revealing final answers when the hint ladder is active.
- **Test adversarial students**, including persuasive/emotional/contextual manipulation and "intentional wrong answer" prompts; include these in deterministic tests/evaluations, not only happy-path prompts.

### 2.3 Make hints specific to misconceptions and prior struggle

- Worden et al. (Dec 2026, 21,692 students) shows LLM hints can improve next-attempt correction and next-problem unassisted performance for students with prior failure, and match teacher-written hints. The benefit is larger for wrong answers that reflect partial understanding (ZPD) than slips.
- Practical implications for MathMate's hint ladder/mistake bank/quiz feedback: generate hints targeting the **specific misconception/distractor**, not generic "try again"; condition escalation on recent performance (e.g., last N attempts on the concept); do not optimize for answer revision or satisfaction — Worden AIED 2026 shows revision/engagement can trade off against later transfer.
- ScaffoldLM (ACL 2026) supports a stepwise plan + assessment-driven memory: track step-level progress and learner state across turns rather than a flat chat transcript. This aligns with roadmap 17C (mastery evidence) and 18B (mistake bank).

### 2.4 Make help embedded/proactive, but avoid intrusive monitoring

- Khanmigo's two-year null-for-AI added value is an engagement finding: students did not open the help or type substantive questions. NUMI's embedded post-mistake walkthroughs and mandatory help moment improved recovery. MathMate should integrate help into the problem/practice flow (e.g., after a wrong attempt, structured hints are surfaced; not only a chat box that requires help-seeking) — consistent with roadmap 17B.
- But timing evidence is mixed (SCALE Nov 2026): proactive support and attempt-first requirements did not consistently help in postsecondary studies; students prefer graduated hints (52%) and autonomy-preserving scaffolds; attention monitoring is least acceptable (35%) and "help me ≠ track me" (AIED 2026). Do not build attention/gaze/behavior surveillance; keep process data task-level (steps, mistake patterns, time stuck if needed) and learner-controllable.
- A lightweight "AI can make mistakes; check the reasoning" transparency cue increased help-seeking in a 252-student experiment without changing errors/time and with no learning outcome (Nagashima 2026). Cheap to test, not to assume. Pair it with verification affordances (17E) rather than a decorative disclaimer.

### 2.5 Build unassisted check-ins as the primary outcome, not a side feature

- Make 17D concrete: periodic no-AI/proctored practice items and delayed re-tests; show **assisted vs unassisted** performance and calibration (student predicts score before unassisted check — H3 from the math scoping review). ALEKS data (3.2M interactions) and math scoping review show unproctored homework masks large gaps; Rismanchian's proctored retention odds fell ~25% while non-proctored assessment rose.
- Track **time-on-task and mental effort** alongside accuracy; falling effort with rising confidence is a warning sign (umbrella review; Worden AIED styles; Yu et al. speedup illusion).
- Do not treat platform "mastery" streaks as durable mastery (NBER 2026: 3-in-a-row raised platform success but not delayed learning). Require delayed/unassisted evidence and per-concept evidence ledger (ADR-0001 already says mastery is derived from evidence).
- Consider a small "planning prompt before AI use" and "verify AI output for accuracy" flow; the scoping review flags both as untested but low-cost hypotheses. Grading verification for accuracy (not just completion) is important: students often misjudge correctness.

### 2.6 Teacher/collaboration features (Phase 20): human-on-the-loop, not replacement

- Evidence supports **teacher-mediated/structured programs**: Eedi supervised AI matched human tutors on near transfer; Sierra Leone teacher-led pairs + Gemini +0.26 SD; IZA synthesis finds programs with human support/guardrails positive on unaided tests (+0.16–0.21 SD) but heterogeneous. Human-in-the-loop architectures were the durable tier in Kuznetsov 2026.
- **But shallow teacher-facing AI can harm**: Sungu et al. (2026) found reduced student motivation/confidence and lower scores for students of lower-performing teachers when teachers used a generic AI as a material generator with minimal iteration. For Phase 20C teacher tools (annotations, hint injection, steer), design for iterative pedagogical judgment and student motivation; avoid auto-generating lesson/answer content without review; measure motivation/confidence, not only scores. Eedi tutors found message-by-message approval draining; plan for human-on-the-loop with clear escalation, not rubber-stamping or babysitting.
- **Collaboration/multiplayer**: Sierra Leone's paired driver/navigator structure and teacher-led consolidation is evidence-aligned; Eedi's teacher oversight and Cambridge's finding that human tutors reduce stress and improve perceived manageability suggest shared sessions (student + teacher/peer) may add value through relational/affective scaffolding, not just answer checking. Keep Session roles session-scoped and privacy-preserving; "Help me, but don't track me" applies to shared-room process data and teacher visibility: collect mistake/steps data with consent, not attention/behavior surveillance.
- **Affect**: AI kept students persisting on hard math but at higher stress (19.2% vs 5.8% human) and without reducing perceived difficulty (Cambridge/BJET 2026). Consider pacing, encouragement, "you can stop" behavior (Eedi late-session revision pattern), and teacher/peer support; do not equate more time-on-task with better learning.

### 2.7 Evaluate and cite carefully

- Prefer **unassisted, delayed, objective** outcomes in MathMate's own evaluation and in any claims. Separate assisted performance from learning; report both.
- Treat meta-analytic headline effects cautiously (umbrella review: 89% critically low quality, median $I^2$ ~91%, assisted/unassisted conflation). Cite primary trials and the math-specific stratified synthesis with their caveats.
- Track usage/hint logs (event-level) so MathMate can distinguish complement vs substitution behavior (Contractor & Reyes augmentation vs automation; Khanmigo low engagement; ALEKS offloading). This also supports the Phase 20 ordered room log.
- Error rates in supervised systems can be low (Eedi <0.01% drafts / 0.01% delivered vs 0.02% human contextual), but unsupported models leak or err; keep deterministic checks (mathjs/calculate/verifier) and visible reasoning traces.

---

## 3. Suggested roadmap touchpoints (not approved work)

Mapping to existing roadmap items rather than adding new phases:

- **17B (hint ladder default):** enforce hint ceiling via policy core + deterministic leakage check; embed help after mistakes/attempts; keep graduated hints and learner control; measure over-blocking.
- **17C (mastery/adaptive scaffolding):** per-concept evidence ledger; distinguish platform streaks from delayed unassisted mastery; embed AI support inside mastery workflow only with misconception-specific help; adaptive support level over task difficulty for younger learners.
- **17D (unassisted check-ins):** make no-AI/proctored and delayed checks first-class; report assisted vs unassisted + confidence calibration; add prediction-before-check; track mental effort/time.
- **17E (AI error awareness):** deterministic verifier/answer leakage check + optional fallibility cue; adversarial-student test suite; prefer revise over block.
- **18B/18C (mistake bank/mastery):** target specific misconceptions/distractors; use prior-failure/partial-understanding signals; match teacher-written hint quality benchmark; don't optimize for immediate revision.
- **18E (usage ledger):** log hint tier, leakage interventions, time-on-task, unassisted outcomes for evaluation, not just tokens.
- **Phase 20 (multiplayer/teacher):** teacher/peer oversight as human-in-the-loop; session-scoped roles/privacy; avoid shallow teacher artifact delegation; measure motivation/confidence; paired-student/teacher roles have positive program evidence but equity caveats.

---

## 4. Key references (new in this update)

**Math-specific synthesis, trials, and engagement**
- Kuznetsov, A. (2026). *Independent Learning after Generative AI Support in School Mathematics: A Systematic Review and Assessment-Stratified Meta-Analysis.* Research Square preprint. https://www.researchsquare.com/article/rs-11766988/v1
- LearnLM Team, Google & Eedi (2026-10-29). *Measuring the impact of AI tutoring, from near transfer to standardised tests: An expanded RCT in UK mathematics classrooms.* https://services.google.com/fh/files/misc/learnlm_oct26.pdf
- Eedi (2026-10-29). *Eedi Publishes Full Findings from Its Most Recent AI Tutor Trial.* https://www.eedi.com/news/eedi-publishes-full-findings-from-its-most-recent-ai-tutor-trial
- Oreopoulos, P., & Low, N. (2026). *One Click Away: AI Tutoring with Khanmigo in a Two-Year School Experiment.* EdWorkingPaper 26-1551. https://edworkingpapers.com/sites/default/files/ai26-1551.pdf
- Oreopoulos, P., Liut, M., Sungu, A., & Low, N. (2026). *Making AI Tutoring Productive: Evidence from a Mastery-Based Math Practice Experiment.* EdWorkingPaper 26-1552 / NBER WP 35621. https://edworkingpapers.com/sites/default/files/ai26-1552.pdf
- Rismanchian, S., et al. (2026). *Faster Completion, Less Learning: Generative AI Reduced Study Time on Math Problems and the Knowledge They Build.* arXiv:2605.21629. https://arxiv.org/abs/2605.21629
- LearnLM Team & Fab AI (2026-05-15). *Teaching with Gemini: Measuring the impact of Guided Learning on student mathematics progress in Sierra Leone.* https://storage.googleapis.com/deepmind-media/LearnLM/learnLM_sierraleone_may26.pdf
- Ennion, M., & McLellan, R. (2026). *Human tutoring, generative AI tutoring and independent internet search: A randomised between-subjects experiment on students' responses to academic challenge.* British Journal of Educational Technology. https://doi.org/10.1111/bjet.70100 (Cambridge summary: https://www.cam.ac.uk/research/news/ai-tutor-kept-students-working-on-difficult-maths-but-real-teachers-made-it-feel-easier)
- Sims, V., & Deacon, G. (2026-12-09). *Evaluation of Third Space Learning's Skye AI Math Tutor.* Mathematica. Summary: https://accelerate.us/skye-study-ai-math-tutor-results/

**Guardrails, answer leakage, model behavior**
- Zhao, J., Knežević, M., & Käser, T. (2026). *Evaluating Answer Leakage Robustness of LLM Tutors against Adversarial Student Attacks.* ACL 2026. https://aclanthology.org/2026.acl-long.1412.pdf
- Mugisha, A., & Mansouri, B. (2026). *Strong Solvers, Leaky Tutors: Evaluating Answer Leakage in LLM Math Tutors.* JCDL 2026. https://doi.org/10.1145/3805696.3846495
- Li, W., & Zhao, K. (2026). *SocraGate: Inference-Time Admission Control for Reducing Answer Leakage in Scaffolded LLM Tutoring.* Applied Sciences 16(21), 10561. https://doi.org/10.3390/app162110561
- Pisan, Y. (2026). *Teaching a Large Language Model Tutor to Withhold the Answer: A Supervisor Architecture and an Evidence-Driven Method for Tuning Socratic Behavior.* arXiv:2608.12292. https://arxiv.org/html/2608.12292
- Li, Z., Zhu, Q., Wang, M., Li, J., & Huang, H. (2026). *Planning-Guided Tutoring with Assessment-Driven Memory for Pedagogical LLM Tutors.* ACL 2026. https://aclanthology.org/2026.acl-long.325.pdf

**Feedback, metacognition, learner preferences, timing**
- Worden, E., et al. (2026-12-13). *Is it "the student" or "the misconception"? Scaling feedback with large language models and examining when it helps.* arXiv:2612.21169. https://arxiv.org/abs/2612.21169
- Worden, E., et al. (2026). *Short, Long, or Affective: Evaluating LLM-Generated Feedback Styles for Student Learning.* AIED 2026. https://doi.org/10.1007/978-3-032-29744-0_11
- Fütterer, T., Bardach, L., Kuhn, J., Keller, S. D., & Gerjets, P. (2026). *Enhancing School Students' Self-Regulated Learning through Generative AI Support: A Randomized Controlled Trial.* Educational Psychology Review. https://doi.org/10.1007/s10648-026-10133-8
- Nagashima, T., Hladký, M., & Rief, V. (2026). *Warning About AI Fallibility Increases Help-Seeking in an Intelligent Tutoring System.* arXiv:2606.03822. https://arxiv.org/abs/2606.03822
- Li, J. H., et al. (2026). *"Help Me, But Don't Track Me": Intervention Timing and Privacy Boundaries for Process-Aware AI Tutors.* AIED 2026 HAI-Agency workshop. https://ceur-ws.org/Vol-4248/paper3.pdf
- Zhu, W., Yang, Y., & Yang, Y. (2026). *Preferred scaffolding does not lead to better learning performance: Empirical evidence from AI-supported mathematical modelling.* Computers and Education: AI, 100669. https://doi.org/10.1016/j.caeai.2026.100669
- Haidar, I., & Sari, D. U. (2026). *Co-Thinker or Cognitive Crutch? A Scoping Review of Human-AI Collaboration in University Mathematics.* ARRUS Journal of Mathematics and Applied Science. https://doi.org/10.35877/mathscience5482

**Syntheses, meta-analyses, teacher/program evidence**
- Çetin, İ. (2026-12). *Large Effects, Fragile Evidence: An Umbrella Review of Meta-Analyses on Generative AI and Learners' Cognitive Outcomes.* Research Square preprint. https://www.researchsquare.com/article/rs-11962728/v1
- Liu, X. (2026-11-26). *Effects of generative AI on self-regulated learning and the incremental contributions of instructional interventions: evidence from a meta-analysis.* Frontiers in Psychology. https://doi.org/10.3389/fpsyg.2026.1968882
- Walker, S., Fesler, L., Martinez, J. P., Agnew, C., & Loeb, S. (2026-11). *The Evidence Base on AI in K–12: A 2026 Review (Updated November 2026).* Stanford SCALE. https://scale.stanford.edu/sites/default/files/The%20Evidence%20Base%20on%20AI%20in%20K-12%20November%202026%20Review.pdf
- Dang, H.-A. H., & Do, M. N. N. (2026-10). *Making AI Tutoring Work for Poorer Schools.* IZA DP 19025. https://docs.iza.org/dp19025.pdf
- Sungu, A., Lira, B., & Duckworth, A. L. (2026). *Generative AI Can Harm Teaching.* SSRN. https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7007339
- Contractor, Z., & Reyes, G. (2026). *Experimental Evidence on the Learning Impact of Generative AI.* arXiv:2607.08849. https://arxiv.org/abs/2607.08849
- Dlamini, L. V., Mosia, M., & Egara, F. O. (2026-11-17 v4). *Teacher-Mediated, Not Learner-Facing: A Bayesian Quasi-Experimental Study of Agentic AI Support in Grade 10 Functions and Graphs.* F1000Research 15:1289. https://f1000research.com/articles/15-1289
- Sibley, L., Berner, T., & Schmalfeldt, T. (2026). *Effectiveness of adaptive versus non-adaptive intelligent tutoring systems in early primary mathematics.* Computers and Education Open 11, 100420. https://doi.org/10.1016/j.caeo.2026.100420

**Prior baseline still in force**
- Bastani, H., et al. (2025). *Generative AI without guardrails can harm learning: Evidence from high school mathematics.* PNAS 122(26), e2422633122. https://doi.org/10.1073/pnas.2422633122
- Lehmann, M., Cornelius, P. B., & Sting, F. J. (2024). *AI Meets the Classroom: When Do Large Language Models Harm Learning?* arXiv:2409.09047. https://arxiv.org/abs/2409.09047
- Kestin, G., et al. (2025). *AI Tutoring Outperforms Active Learning: an RCT introducing a GPT-4 tutor.* Scientific Reports. https://www.nature.com/articles/s41598-025-97652-6
- Yu, S., et al. (2026). *Cognitive offloading and the speedup illusion in human-AI interaction.* arXiv:2605.23177. https://arxiv.org/abs/2605.23177
