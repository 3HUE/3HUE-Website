#!/usr/bin/env python3
"""The guided-tour script. Run this to regenerate content/tour.json (python tools/script.py).
Every guide line gets an id = "<node>-<n>"; tools/build-voice.py renders media/voice/<id>.mp3 + .json timings."""
import json, os

R = 'media/scene/rooms/'
G = {'name': 'Ava', 'title': 'Your 3HUE guide', 'voice': 'en-US-AvaNeural'}
GUIDES = {   # two personas; every unpinned line is rendered in both voices (media/voice/<id>/)
    'ava':  {'name': 'Ava',  'title': 'Your 3HUE guide', 'voice': 'en-US-AvaNeural',    'tone': 'blue'},
    'huey': {'name': 'Huey', 'title': 'Your 3HUE guide', 'voice': 'en-US-AndrewNeural', 'tone': 'teal'},
}

def cam(x0=0.5, y0=0.5, z0=1.0, x1=0.5, y1=0.5, z1=1.08):
    return {'from': {'x': x0, 'y': y0, 'z': z0}, 'to': {'x': x1, 'y': y1, 'z': z1}}

def chips(title, items): return {'type': 'chips', 'title': title, 'items': items}
def stats(items): return {'type': 'stats', 'items': items}
def card(title, body, img=None): return {'type': 'card', 'title': title, 'body': body, 'img': img}
def image(src, cap): return {'type': 'image', 'src': src, 'cap': cap}

N = {}
def L(text, show=None, who=None, plain=None):
    """A line. `who` pins the speaker (ava/huey) — otherwise the active guide speaks it.
    `text` may contain {name}; then `plain` is the name-free version that gets pre-rendered."""
    if '{name}' in text and plain is None: raise ValueError('plain form required: ' + text)
    return {'text': text, 'show': show, 'who': who, 'plain': plain}
def scene(id, chapter, bg, lines, next=None, cam_=None, title=None, choice=None, guide=None):
    ls = []
    for i, l in enumerate(lines):
        if isinstance(l, tuple): l = L(*l)
        ls.append({'id': f'{id}-{i+1}', **l})
    N[id] = {'type': 'scene', 'chapter': chapter, 'bg': bg, 'cam': cam_ or cam(), 'title': title,
             'lines': ls, 'next': next, 'choice': choice, 'guide': guide}
def choice(prompt, options, remember=None):
    return {'prompt': prompt, 'remember': remember, 'options': options}
def opt(label, next, tag=None, sub=None): return {'label': label, 'next': next, 'tag': tag, 'sub': sub}

# ---------------------------------------------------------------- 1. Arrival
scene('arrive', 'Arrival', R + 'vision.jpg', [
    L("Welcome to 3HUE. I'm Ava, and I'll be your guide through the building today.", who='ava'),
    L("Everything you're about to see is real: five managed security programs, the leadership office, an engineering bridge, a boardroom, and the pathway that connects them. It's how 3HUE turns governance into decisions executives can act on.", who='ava'),
    L("One quick thing before we walk — what should I call you? Say it or type it. Or skip it, and we'll just get going.", who='ava'),
], cam_=cam(0.5, 0.55, 1.0, 0.5, 0.5, 1.10), title='Inside 3HUE',
   choice={'type': 'name', 'prompt': 'What should I call you?', 'next': 'meet', 'remember': 'name'})

scene('meet', 'Arrival', R + 'vision.jpg', [
    L("Great to meet you, {name}. Before we set off — this is Huey, my co-worker. He's walked more visitors through this building than anyone here.", who='ava',
      plain="Great. Before we set off — this is Huey, my co-worker. He's walked more visitors through this building than anyone here."),
    L("Hi {name} — good to have you here.", who='huey', plain="Hi — good to have you here."),
    L("So — would you like Huey to lead the tour today? Otherwise you're stuck with me, and I promise I'm good company.", who='ava'),
], choice=choice('Would you like Huey to lead the tour?', [
       opt('Yes — let Huey take it from here', 'handoff', 'huey'),
       opt('No thanks, Ava — let\'s go', 'stay', 'ava'),
   ], remember='guide'))

scene('handoff', 'Arrival', R + 'vision.jpg', [
    L("All yours, Huey. Don't let them skip the boardroom.", who='ava'),
    L("I never do. Thanks, Ava — I'll take good care of them.", who='huey'),
    L("Alright, {name}. Let's walk.", who='huey', plain="Alright. Let's walk."),
], next='audience', guide='huey')

scene('stay', 'Arrival', R + 'vision.jpg', [
    L("Then it's you and me. Huey, I'll send them your way if they have the hard questions.", who='ava'),
    L("Any time. Enjoy the building.", who='huey'),
], next='audience', guide='ava')

scene('audience', 'Arrival', R + 'vision.jpg', [
    L("Before we walk, tell me who I'm walking with, {name}. I'll shape the tour around what matters to you.",
      plain="Before we walk, tell me who I'm walking with. I'll shape the tour around what matters to you."),
], choice=choice('Who am I walking with today?', [
       opt('An executive weighing the investment', 'why', 'exec', 'CEO, CFO, board member'),
       opt('A technology leader', 'why', 'tech', 'CIO, CISO, head of IT'),
       opt('A security or compliance practitioner', 'why', 'practitioner', 'GRC, audit, risk, IT security'),
       opt('Just show me everything', 'why', 'all'),
   ], remember='audience'))

# ---------------------------------------------------------------- 2. Why this exists
scene('why', 'Why this building exists', R + 'boardroom.jpg', [
    ("Let's start where most security conversations end — in the boardroom. The reason 3HUE built this model is simple: the adversary got faster than the traditional way of defending.", None),
    ("A zero-day can become a breach in under thirty minutes. Seventy-one percent of breaches are only detected after the data has already left. And deepfake-driven fraud rose nine hundred percent in a single year.",
     stats([{'n': '<30 min', 'l': 'zero-day to breach'}, {'n': '71%', 'l': 'breaches detected after exfiltration'}, {'n': '900%', 'l': 'rise in deepfake fraud'}])),
    ("At the same time, the pressure from the other direction is rising. Seventy-two new privacy laws were proposed in one year, ninety-two percent of boards now expect reporting on cyber and compliance posture, and sixty percent of consumers walk away after a data misuse event.",
     stats([{'n': '72', 'l': 'new privacy laws proposed in a year'}, {'n': '92%', 'l': 'of boards expect cyber posture reporting'}, {'n': '60%', 'l': 'consumer abandonment after data misuse'}])),
    ("Tools alone can't close that gap. What closes it is a program: governance that sets direction, engineering that closes the gaps, and operations that watch around the clock — all feeding one picture the executives at this table can trust.", None),
], next='model', cam_=cam(0.5, 0.5, 1.12, 0.5, 0.48, 1.0))

# ---------------------------------------------------------------- 3. The model
scene('model', 'The model: three layers', 'media/scene/master.jpg', [
    ("Here's the whole building at once. 3HUE calls it Virtual CIO-as-a-Service, and it's built top-down in three layers.",
     chips('Three layers, one program', ['01 · GRC management layer — tone at the top', '02 · Security Engineering & Architecture', '03 · Security Operations — Managed Detection & Response'])),
    ("The wings are the GRC management layer. The vCISO seat sets the tone at the top, and four managed programs set policy, manage risk, respond to incidents, and validate vendors. Above them, the engineering bridge, Security Engineering & Architecture, is the fifth managed program: it turns findings into architecture and hands-on fixes. And underneath everything, Managed Detection & Response watches in real time.",
     chips('Five managed programs', ['Information Security & Privacy Program (ISP)', 'Risk Management Program (RMP)', 'Cyber Incident Response Program (CIRP)', 'Vendor Compliance Program (VCP)', 'Security Engineering & Architecture (SEA)'])),
    L("Each program is a room. We won't visit every one unless you want to — so tell me where the pressure is right now, {name}, and I'll take you there first.",
      plain="Each program is a room. We won't visit every one unless you want to — so tell me where the pressure is right now, and I'll take you there first."),
], cam_=cam(0.5, 0.45, 1.25, 0.5, 0.5, 1.0),
   choice=choice('Where is the pressure most acute right now?', [
       opt('Incidents and response readiness', 'cirp', 'cirp', 'Cyber Incident Response Program (CIRP)'),
       opt('Audits and compliance deadlines', 'isp', 'audit', 'Information Security & Privacy Program (ISP)'),
       opt('Risk visibility for leadership', 'rmp', 'rmp', 'Risk Management Program (RMP)'),
       opt('Third-party and vendor risk', 'vcp', 'vcp', 'Vendor Compliance Program (VCP)'),
       opt('We need to build the program itself', 'isp', 'isp', 'Information Security & Privacy Program (ISP)'),
       opt('We lack senior security leadership', 'vciso', 'vciso', 'The vCISO seat: leadership, not a program'),
   ], remember='pressure'))

# ---------------------------------------------------------------- 4. Programs (and the leadership office)
# The tour speaks no prices and no hour figures (the Pricing page carries the Client Vision and Snapshot prices, the pricing builder the Managed ones), so a price change needs no re-voicing.
HUB = choice('Where next, {name}?', [
    opt('Information Security & Privacy Program', 'isp', 'isp'), opt('Risk Management Program', 'rmp', 'rmp'),
    opt('Cyber Incident Response Program', 'cirp', 'cirp'), opt('Vendor Compliance Program', 'vcp', 'vcp'),
    opt('The vCISO seat', 'vciso', 'vciso', 'Leadership, not a program'),
    opt('Continue to the engineering bridge', 'sea', 'continue', 'Security Engineering & Architecture, the fifth program'),
])
PACKAGES = stats([{'n': 'Annual', 'l': 'subscription'}, {'n': '2 packages', 'l': 'Retainer or Deliverables'}, {'n': 'Priced', 'l': 'in the pricing builder'}])
scene('isp', 'Information Security & Privacy Program', R + 'isp.jpg', [
    ("This is the Information Security & Privacy Program room — where a formal program is built and kept alive. Policies, standards, a control baseline, and clear ownership, aligned to frameworks like SCF, NIST, or ISO.", None),
    ("The program formalizes roles and responsibilities, drives consistency across security operations and governance, and scales as regulatory or customer demands grow. Most clients see a mature SOC 2, PCI-DSS, or CMMC-aligned program stood up in under six months.",
     chips('What the ISP delivers', ['Policies, standards & control baseline', 'Roles, responsibilities & ownership', 'Consistent governance across operations', 'Scales with regulatory & customer demands'])),
    ("Like the other governance programs, it's an annual subscription in one of two packages: Retainer, priced on included consulting hours, or Deliverables, priced on defined deliverables. Its list prices come from the pricing builder, which asks for a work email first.",
     PACKAGES),
], choice=HUB, cam_=cam(0.58, 0.42, 1.0, 0.5, 0.5, 1.1))
scene('cirp', 'Cyber Incident Response Program', R + 'cirp.jpg', [
    ("The incident response room. When something goes wrong at two in the morning, this is the program that decides who does what, in what order, and who gets told.", None),
    ("CIRP delivers structured response planning and incident command: clear roles and escalation paths for crisis scenarios, coordinated containment and recovery, and tabletop exercises so the first real incident isn't the first rehearsal.",
     chips('Prepare → Detect → Contain → Investigate → Recover', ['Response planning & playbooks', 'Incident command & escalation paths', 'Annual simulations and tabletop exercises', 'Lessons learned flow back into the risk register'])),
    ("3HUE's teams have led clients through ransomware, data breaches, and insider threats — calm in crisis, clarity through chaos. The Cyber Incident Response Program is an annual subscription, in the Retainer or the Deliverables package.",
     stats([{'n': '2 packages', 'l': 'Retainer or Deliverables'}, {'n': '15 min', 'l': 'detection to client notification'}, {'n': '24/7', 'l': 'incident coordination'}])),
], choice=HUB, cam_=cam(0.55, 0.42, 1.0, 0.5, 0.5, 1.1))
scene('vciso', 'The vCISO seat', R + 'vciso.jpg', [
    ("The executive office. This room isn't a program: it's leadership. The vCISO seat puts a named fractional CISO with your leadership, shaping strategy, driving decisions, and owning the security conversation with the board.", None),
    ("There are three ways to cover leadership. No seat, if you already have a security leader. CISO Support, in Starter, Standard, or Premium, to back your own team. Or the vCISO seat, and for regulated or multi-entity organizations, the Regulated and multi-entity vCISO bundle.",
     chips('Leadership options', ['Option 1 · No seat — you have a security leader', 'Option 2 · CISO Support — Starter, Standard or Premium', 'Option 3 · The vCISO seat — or the Regulated and multi-entity vCISO bundle'])),
    ("The seat keeps a monthly cadence, holds your risk appetite and security policy in the Client Vision workspace, brings the quarterly board pack, and acts as audit liaison when the auditor arrives. It's the resource that can capably carry M&A due diligence, and the questions a board asks after a peer gets breached.",
     stats([{'n': 'Monthly', 'l': 'leadership cadence'}, {'n': 'Quarterly', 'l': 'board pack'}, {'n': 'Board-ready', 'l': 'risk & compliance reporting'}])),
], choice=HUB, cam_=cam(0.5, 0.45, 1.0, 0.5, 0.5, 1.1))
scene('rmp', 'Risk Management Program', R + 'rmp.jpg', [
    ("The risk room. The Risk Management Program establishes a real risk function: identify, prioritize, and mitigate — and then keep doing it, so leadership sees risk posture as a living picture, not an annual report.", None),
    ("It prioritizes security investments on actual risk instead of fear, supports risk registers, assessments, and remediation tracking, and builds a culture where decisions are risk-informed. It also makes you ready for regulatory reviews and partner due diligence.",
     chips('What the RMP delivers', ['Enterprise risk strategy & oversight', 'Risk register, assessments & treatment tracking', 'Investment prioritized on real risk', 'Ready for regulators and partner due diligence'])),
    ("It supports ISO 31000, NIST RMF, NIST CSF, and COSO ERM, and like the other governance programs, it's an annual subscription, in the Retainer or the Deliverables package.",
     stats([{'n': 'Annual', 'l': 'subscription'}, {'n': '2 packages', 'l': 'Retainer or Deliverables'}, {'n': 'Continuous', 'l': 'risk monitoring & advisory'}])),
], choice=HUB, cam_=cam(0.55, 0.42, 1.0, 0.5, 0.5, 1.1))
scene('vcp', 'Vendor Compliance Program', R + 'vcp.jpg', [
    ("The third-party risk room. Your risk doesn't stop at your firewall — it lives in every supplier with access to your data. The Vendor Compliance Program manages that exposure continuously.", None),
    ("It aligns vendor practices with your risk tolerance, contractual controls, and regulatory expectations; keeps audit-ready documentation of vendor assurance; and validates the attack surface of high-risk vendors proactively rather than after an incident.",
     chips('What the VCP delivers', ['Vendor profiles, tiers & minimum requirements', 'Contract review & ongoing monitoring', 'Attack-surface posture validation', 'Audit-ready vendor assurance records'])),
    ("It follows the size of your vendor estate. It's an annual subscription in two packages: the Retainer comes per vendor, tiered by criticality, and Deliverables comes in blocks of up to five vendors. Volume beyond the list prices is scoped on a call.",
     stats([{'n': 'Sized', 'l': 'by the vendors covered'}, {'n': '2 packages', 'l': 'Retainer or Deliverables'}, {'n': 'Continuous', 'l': 'third-party assurance'}])),
], choice=HUB, cam_=cam(0.6, 0.42, 1.0, 0.5, 0.5, 1.1))

# ---------------------------------------------------------------- 5. Engineering bridge
scene('sea', 'Security Engineering & Architecture', R + 'sea.jpg', [
    ("Up on the bridge: Security Engineering & Architecture, the fifth managed program. Governance finds the gaps — this team closes them. Advisory, design, and hands-on engineering across Architecture, Build, Secure, and Operate.",
     chips('ISG-SEA', ['Architecture', 'Build', 'Secure', 'Operate'])),
    ("This is what makes the model different from a report. A finding in a risk room becomes a design change, a hardened configuration, or an identity control — and it's tracked back to the risk register when it's done.", None),
    ("Everything here is delivered on your platform. For organizations under about five thousand information assets, 3HUE deploys its GRC system on your Microsoft 365 tenant; if you already run an enterprise GRC platform, the team configures and maintains that instead.",
     card('On your platform', 'M365 GRC deployment for smaller estates, or configuration and maintenance of your existing enterprise GRC system.', 'media/systems/m365-grc.jpg')),
], next='fabric', cam_=cam(0.5, 0.42, 1.0, 0.5, 0.5, 1.1))

# ---------------------------------------------------------------- 6. The fabric & Client Vision
scene('fabric', 'The fabric & Client Vision', R + 'vision.jpg', [
    ("This is the heart of the building: the AiVRIC Risk Intelligence Fabric. AiVRIC is the platform 3HUE runs to monitor your estate and to power Client Vision — and it's where every program's signal converges: findings from the GRC rooms, changes detected across your cloud and endpoints, and events from the SOC — one data layer under every decision.", None),
    ("What executives see is Client Vision: four panels. Posture — your unified cloud, AI, and control posture across the estate. Priorities — findings ranked by business impact, not just severity. Progress — treatments, SLAs, and audit readiness tracked in one place. And Decisions — board-ready readouts.",
     chips('Client Vision', ['Posture', 'Priorities', 'Progress', 'Decisions'])),
    ("Continuous change detection feeds it in real time — inspectors for Azure, AWS, Microsoft 365, and endpoint agents across on-premises and cloud — with actionable indicators of risk defined in your runbooks.",
     card('Continuous change detection', 'Real-time detection of unauthorized changes and misconfigurations, with risk-posture notifications tied to your GRC runbooks.', 'media/systems/change-detection.png')),
    ("Underneath, Managed Detection & Response — operated with 3HUE's SOC partner Whitedog — provides twenty-four-seven monitoring, advanced threat detection, and continuous incident response across endpoints and cloud workloads, with client notification within fifteen minutes of detection.",
     stats([{'n': '24/7', 'l': 'managed detection & response'}, {'n': '15 min', 'l': 'detection to notification'}, {'n': '50+', 'l': 'commercial & open-source tools'}])),
], next='exec', cam_=cam(0.5, 0.5, 1.15, 0.5, 0.5, 1.0))

# ---------------------------------------------------------------- 7. Executive alignment
scene('exec', 'Executive Alignment & Decisions', R + 'boardroom.jpg', [
    ("Back at the table. This is where every stream ends — 3HUE advisors sit with your executives to translate findings into business impact, set priorities, assign accountability, and approve action.", None),
    L("The business case sounds different depending on who's asking. Tell me whose lens to use, {name}, and I'll make the case the way they'd want to hear it.",
      plain="The business case sounds different depending on who's asking. Tell me whose lens to use, and I'll make the case the way they'd want to hear it."),
], cam_=cam(0.5, 0.5, 1.0, 0.5, 0.52, 1.1),
   choice=choice('Whose lens should I use for the business case?', [
       opt('The CEO', 'exec-ceo', 'ceo', 'Trust, growth, continuity'),
       opt('The CFO', 'exec-cfo', 'cfo', 'Cost, predictability, exposure'),
       opt('The CIO', 'exec-cio', 'cio', 'Roadmap velocity, uptime'),
       opt('The Board', 'exec-board', 'board', 'Enterprise value, oversight'),
   ], remember='lens'))
scene('exec-ceo', 'For the CEO', R + 'boardroom.jpg', [
    ("For the CEO, security is about trust, brand, and momentum. The vCISO seat delivers board-level cybersecurity leadership that connects risk to innovation and growth. Managed GRC programs integrate governance into daily operations so regulatory exposure shrinks and the company keeps its agility.",
     chips('CEO outcomes', ['Stronger customer trust & brand loyalty', 'Revenue growth through secure innovation', 'No high-impact incident stalling strategic initiatives'])),
    ("And Managed Detection & Response protects uptime and customer trust in real time. The argument to make: quantify avoided costs — breach recovery, lost deals, delayed M&A — and frame security as what lets the company move faster, not slower.", None),
], next='engage', cam_=cam(0.45, 0.5, 1.05, 0.5, 0.5, 1.12))
scene('exec-cfo', 'For the CFO', R + 'boardroom.jpg', [
    ("For the CFO, the case is financial risk management. The vCISO seat aligns cybersecurity with enterprise risk to improve cost control. Managed GRC programs reduce compliance costs and audit effort by embedding controls into daily operations — audit prep stops being a fire drill.",
     chips('CFO outcomes', ['Reduced financial & reputational exposure', 'Lower total cost of maintaining compliance', 'Predictable security spend aligned to goals'])),
    ("Managed Detection & Response delivers twenty-four-seven response at a predictable cost with no added headcount or tech licenses. Show the ROI as breach costs avoided, audit savings, and — critically — budget volatility removed.", None),
], next='engage', cam_=cam(0.55, 0.5, 1.05, 0.5, 0.5, 1.12))
scene('exec-cio', 'For the CIO', R + 'boardroom.jpg', [
    ("For the CIO, security has to be a delivery enabler. The vCISO seat integrates security strategy into IT planning and architecture so modernization is risk-aligned from the start. Managed GRC embeds controls into delivery pipelines, which improves roadmap velocity and audit readiness at the same time.",
     chips('CIO outcomes', ['Faster delivery of digital initiatives with less risk', 'Security-aligned IT execution that scales', 'Fewer disruptions from cyber incidents'])),
    ("Managed Detection & Response watches infrastructure and workloads around the clock and takes load off internal teams. Map the investment to KPIs the CIO already reports: faster deployment, fewer audit findings, better SLA compliance.", None),
], next='engage', cam_=cam(0.5, 0.45, 1.05, 0.5, 0.5, 1.12))
scene('exec-board', 'For the Board', R + 'boardroom.jpg', [
    ("For the Board, it's about enterprise value and oversight. The vCISO seat aligns cybersecurity with strategy and board risk oversight — enabling secure execution of growth, M&A, and innovation. Managed GRC reinforces governance with embedded controls that lower audit risk and improve the board's reporting posture.",
     chips('Board outcomes', ['Stakeholder confidence through governance transparency', 'Faster time-to-market through trusted transformation', 'Reduced regulatory & reputational exposure'])),
    ("Managed Detection & Response gives twenty-four-seven visibility and board assurance on incident response. Tell fiduciary-aligned stories — governance lapses, disclosure risk, recovery leadership — and use peer benchmarks to show where similar companies invest to stay compliant and competitive.", None),
], next='engage', cam_=cam(0.5, 0.5, 1.12, 0.5, 0.5, 1.0))

# ---------------------------------------------------------------- 8. How we engage
scene('engage', 'How 3HUE engages', R + 'plan.jpg', [
    ("So how does an engagement actually run? Three steps. Step one, govern and plan: each of the four governance programs is scoped in a client operating plan with its own runbook, performance reporting is defined, and a shared responsibility matrix is agreed so nothing falls between the cracks.",
     chips('Step 1 · Govern & plan', ['Client operating plan', 'A runbook for each governance program', 'Performance reporting', 'Shared responsibility matrix'])),
    ("Step two, GRC operations: deploy the GRC system on your M365 tenant or your enterprise platform, define the control baseline, and operationalize the managed programs — secure share, request workflows, client portal, risk register, vendor profiles, action plans, and BI.",
     chips('Step 2 · Deploy GRC operations', ['GRC system on M365 or your platform', 'Control baseline tailored to your risk', 'Client portal, risk register, vendor profiles', 'Continuous change detection'])),
    ("Step three, security operations: Managed Detection & Response — twenty-four-seven monitoring, advanced threat detection, and continuous incident response across endpoints and cloud workloads — with continuous oversight by the vCISO seat and the GRC team, so incident response never creates a compliance problem.",
     chips('Step 3 · Managed Detection & Response', ['MDR — Complete', 'MXDR Starter', 'MXDR — SIEM Add-on', '24/7 monitoring & continuous incident response'])),
    ("Pricing follows the same shape. Leadership: the vCISO seat, the Regulated and multi-entity vCISO bundle, or CISO Support. The four governance programs, each an annual subscription in the Retainer or the Deliverables package, and Security Engineering & Architecture, billed by the hour and scoped on a call. And Managed Detection & Response. The Client Vision workspace is included in Managed by 3HUE, and the pricing builder lists every managed line with its list price, after a work-email check.",
     chips('Pricing follows the same shape', ['Leadership · vCISO seat, the bundle, or CISO Support', 'Governance programs · each Retainer or Deliverables', 'Security Engineering & Architecture · by the hour, scoped on a call', 'Managed Detection & Response', 'Client Vision workspace included in Managed by 3HUE'])),
], next='pathway', cam_=cam(0.5, 0.5, 1.0, 0.5, 0.5, 1.1))

# ---------------------------------------------------------------- 9. Pathway & getting started
scene('pathway', 'Enterprise Maturity Pathway', 'media/scene/master.jpg', [
    ("Last stop: the pathway along the base of the building. Baseline, Establish, Operationalize, Integrate, Optimize — every client is somewhere on it, and the first step depends on where you are today.",
     chips('Enterprise Maturity Pathway', ['Baseline', 'Establish', 'Operationalize', 'Integrate', 'Optimize'])),
    L("So, {name} — where are you today?", plain="So — where are you today?"),
], cam_=cam(0.5, 0.9, 1.6, 0.5, 0.85, 1.35),
   choice=choice('Where is your organization today?', [
       opt('No formal program in place', 'start-none', 'none', 'Or no enterprise-wide evaluation recently'),
       opt('A program exists, but needs a strategic review', 'start-partial', 'partial'),
       opt('Urgent audit deadline or compliance gap', 'start-urgent', 'urgent', 'SOC 2, HIPAA, CMMC, ISO 27001, EU AI Act'),
   ], remember='state'))
SNAPSHOT = chips('The Snapshot includes', ['Client Vision workspace set up', 'CloudSignals & AI Signals running for the ten days', 'AI use-case map', 'Governance gap view', 'Readiness assessment', '90-day action plan', 'Executive readout', 'Decision framework'])
scene('start-none', 'Getting started', R + 'hallway-1.jpg', [
    ("With no formal program in place, the usual first step is the AI & Security Risk Posture Snapshot. It's optional: you never need it before Managed by 3HUE or any other engagement.",
     SNAPSHOT),
    ("Your Client Vision workspace is set up, with CloudSignals and AI Signals running for the ten days. Then come the written deliverables: an AI use-case map, a governance gap view, a readiness assessment, a ninety-day action plan, an executive readout, and a decision framework.", None),
], next='close', cam_=cam(0.5, 0.5, 1.0, 0.5, 0.5, 1.1))
scene('start-partial', 'Getting started', R + 'hallway-3.jpg', [
    ("With a program already in place, there are two easy ways in: the AI & Security Risk Posture Snapshot, for a fresh read on where your program stands, or a fifteen-minute call with Client Success to talk through what you have.",
     chips('Two ways in', ['AI & Security Risk Posture Snapshot (optional)', 'A 15-minute call with Client Success'])),
    ("From there, you decide which managed programs to switch on: each governance program in the Retainer or the Deliverables package, and Security Engineering & Architecture by the hour, scoped on a call.", None),
], next='close', cam_=cam(0.5, 0.5, 1.0, 0.5, 0.5, 1.1))
scene('start-urgent', 'Getting started', R + 'hallway-2.jpg', [
    ("When the deadline is real, the first step is the readiness program for your framework — SOC 2, HIPAA, CMMC Level 2, ISO 27001 or 27701, or the EU AI Act — scoped on a call.",
     chips('What you get', ['A readiness program for your framework, scoped on a call', 'Periodic Controls Gap Assessment against the framework', 'Remediation plans', 'Engineering resources to close gaps'])),
    ("A Periodic Controls Gap Assessment shows where you stand against the framework, and engineering resources stand by to close the gaps before the auditor does.", None),
], next='close', cam_=cam(0.5, 0.5, 1.0, 0.5, 0.5, 1.1))

# ---------------------------------------------------------------- 10. Close
scene('close', 'Before you go', R + 'vision.jpg', [
    L("That's the building, {name}. Governance that sets direction, engineering that closes gaps, operations that never sleep — and one fabric feeding the decisions at the table.",
      plain="That's the building. Governance that sets direction, engineering that closes gaps, operations that never sleep — and one fabric feeding the decisions at the table."),
    L("It's been a pleasure walking it with you, {name}. I can send you a summary of the rooms you visited, answer a specific question, or connect you with 3HUE's Client Success team. What would you like?",
      plain="It's been a pleasure walking it with you. I can send you a summary of the rooms you visited, answer a specific question, or connect you with 3HUE's Client Success team. What would you like?"),
], cam_=cam(0.5, 0.5, 1.1, 0.5, 0.5, 1.0),
   choice=choice('What would you like to do?', [
       opt('Email me a summary of my tour', 'action:email-summary', 'email'),
       opt('I have a question', 'action:ask', 'ask'),
       opt('Book a conversation with Client Success', 'action:book', 'book', 'info.3hue.net/start-now · 855-374-7129'),
       opt('Replay the tour', 'arrive', 'replay'),
   ]))

TOUR = {
    'guide': G, 'guides': GUIDES,
    'start': 'arrive',
    'chapters': ['arrive', 'why', 'model', 'isp', 'rmp', 'cirp', 'vcp', 'vciso', 'sea', 'fabric', 'exec', 'engage', 'pathway', 'close'],
    'programs': ['isp', 'rmp', 'cirp', 'vcp', 'sea'],          # the five managed programs
    'rooms': ['isp', 'rmp', 'cirp', 'vcp', 'vciso'],          # the hub's rooms: four programs and the leadership office
    'contact': {'phone': '855-374-7129', 'web': 'https://info.3hue.net/start-now', 'email': 'success@3hue.net'},
    'nodes': N,
}
if __name__ == '__main__':
    os.makedirs('content', exist_ok=True)
    json.dump(TOUR, open('content/tour.json', 'w'), indent=1, ensure_ascii=False)
    n = sum(len(v['lines']) for v in N.values()); w = sum(len(l['text'].split()) for v in N.values() for l in v['lines'])
    print(f'{len(N)} nodes, {n} lines, {w} words (~{w/150:.1f} min of speech)')
