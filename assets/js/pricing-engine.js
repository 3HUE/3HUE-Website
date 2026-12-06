/* 3HUE pricing engine. One set of rules turns the builder's answers into a lane, a plan, add-ons, programs and totals.
   The same module runs in the browser (the live summary while answering) and in the Pages Function (the stored quote),
   so the number a visitor sees while answering is the number on their page. CATALOG holds every price. Maintained by hand since
   2026-12-05: assets/js/pricing-engine.js and functions/pricing/_engine.js are identical copies; change both together. See scripts/MAINTENANCE.md. */
export const CATALOG = {"version": "2026 list", "note": "Single source of truth for every price the site and the pricing builder show.", "validityDays": 90, "plans": {"free": {"name": "Client Vision Free", "monthly": 0, "annual": 0, "monthToMonth": 0, "line": "One workspace, your records, one cloud account, a monthly domain snapshot, up to five collaborators."}, "assurance": {"name": "Client Vision Assurance", "monthly": 499, "annual": 5988, "monthToMonth": 599, "line": "CloudSignals across AWS, Azure, GCP and Microsoft 365, RiskOps, one governance pack, the TrustSignals trust center and unlimited collaborators; 3 cloud accounts, 2,500 resources, daily scans, 12-month history."}, "multi": {"name": "Client Vision Assurance Multi", "monthly": 699, "annual": 8388, "monthToMonth": 839, "line": "The same program, with the TrustSignals trust center, unlimited collaborators and all six governance packs: SOC 2, HIPAA, ISO 27001, ISO 27701, CMMC and PCI DSS."}}, "addons": {"ai_signals": {"name": "AI Signals", "monthly": 299, "line": "AI system inventory, 100k traces and 500 eval runs a month, 90-day retention, bring your own model keys."}, "ai_signals_scale": {"name": "AI Signals Scale", "monthly": 599, "line": "AI Signals with larger allowances for production AI at scale."}, "capacity_plus": {"name": "Capacity+", "monthly": 299, "line": "Raises the plan allowance to 10 cloud accounts and 10,000 monitored resources."}}, "snapshot": {"name": "AI & Security Risk Posture Snapshot", "fee": 4950, "line": "Ten business days: your Client Vision workspace set up with CloudSignals and AI Signals running, then an AI use-case map, governance gap view, readiness assessment, 90-day action plan, executive readout and decision framework.", "credit": "Credited in full against year one of Managed by 3HUE when you continue within 60 days of the Snapshot invoice date; not credited against a Client Vision plan. The Snapshot is optional: it is never required before Managed by 3HUE or any other engagement."}, "managed": {"seat": {"name": "vCISO seat", "monthly": 2450, "from": true, "line": "A named fractional CISO, monthly cadence and a quarterly board pack."}, "bundle": {"name": "Regulated and multi-entity vCISO bundle", "monthly": 7950, "from": true, "line": "The seat sized for several entities or a regulated, multi-framework program, with the Deliverables packages of the Information Security & Privacy, Risk Management and Cyber Incident Response programs included."}, "programs": {"rmp": {"name": "Risk Management Program (RMP)", "packages": {"retainer": {"code": "ISG-GRC-RMP-IRMG-26-M01", "annual": 18840, "monthly": 1570, "line": "Risk management systems and processes run in your ISMS; 4 consulting hours per period."}, "deliverables": {"code": "ISG-GRC-M-RMP-SPB-26-S01", "annual": 8840, "monthly": 737, "line": "Quarterly threat and compliance reviews, semi-annual risk committee updates, continuous risk identification and treatment tracking, Risk Register and POA&M management. Supports ISO 31000, NIST RMF, NIST CSF and COSO ERM."}}}, "cirp": {"name": "Cyber Incident Response Program (CIRP)", "packages": {"retainer": {"code": "ISG-GRC-IRP-CIRP-26-M01", "annual": 23100, "monthly": 1925, "line": "IR program, procedures, plans, playbooks and remediation plans kept current; 60 consulting hours a year."}, "deliverables": {"code": "ISG-GRC-M-RMP-CIRP-26-S01", "annual": 33726, "monthly": 2811, "line": "Annual CONOPS and IR plan maintenance, two tabletop exercises with after-action reports, annual maintenance of five IR playbooks."}}}, "isp": {"name": "Information Security & Privacy Program (ISP)", "packages": {"retainer": {"code": "ISG-GRC-ISP-ISPG-26-M01", "annual": 61600, "monthly": 5133, "line": "ISMS scope, Statement of Applicability and System Security Plan maintenance; 40 consulting hours a quarter."}, "deliverables": {"code": "ISG-GRC-M-ISP-SPB-26-S01", "annual": 42400, "monthly": 3533, "line": "ISMS governance, Statement of Applicability and scope maintenance, System Security Plan maintenance, continuous ISO 27001 / 27701 alignment; 40 consulting hours a quarter (160 a year)."}}}, "vcp": {"name": "Vendor Compliance Program (VCP)", "packages": {"retainer": {"codes": ["ISG-GRC-VCP-3PDD-26-M01", "ISG-GRC-VCP-3PDD-26-M02", "ISG-GRC-VCP-3PDD-26-M03"], "perVendorYear": 1155, "tiers": {"tier1": 5775, "tier2": 3080, "tier3": 1155}, "line": "Vendor risk monitoring, assessment coordination, compliance status and governance reporting, by vendor criticality."}, "deliverables": {"code": "ISG-GRC-M-VCP-SPB-26-S01", "annual": 6625, "monthly": 552, "vendors": 5, "line": "The same services for up to 5 vendors; each further block adds up to 5.", "block": {"code": "ISG-GRC-M-VCP-ADD-26-M01", "monthly": 800, "vendors": 5}}}}, "sea": {"name": "Security Engineering & Architecture (SEA)", "hourly": 385, "line": "Remediation and architecture hours, scoped on the call."}}}, "fixed": {"ir_playbook": {"name": "Cyber-IR playbook development", "oneTime": 7700, "line": "Step-by-step playbooks for ransomware, data breach, BEC, DDoS and insider threat."}, "ttx": {"name": "Tabletop exercise", "oneTime": 5775, "line": "A facilitated incident simulation for leadership and responders."}, "risk_assessment": {"name": "Initial risk assessment", "oneTime": 19250, "tiers": {"small": 19250, "mid": 46200, "large": 92400}, "line": "Framework-aligned risk assessment; the small-scope figure is shown, larger scopes on the call."}}};

export const FRAMEWORKS = { soc2: 'SOC 2', hipaa: 'HIPAA', cmmc: 'CMMC Level 2', iso27001: 'ISO 27001', iso27701: 'ISO 27701', pci: 'PCI DSS', euai: 'EU AI Act', nist: 'NIST CSF 2.0' };
const PACKS = ['soc2', 'hipaa', 'iso27001', 'iso27701', 'cmmc', 'pci'];
const PROGRAMS = ['isp', 'rmp', 'cirp', 'vcp']; // the programs that come in two packages
const PACKAGE_NAMES = { retainer: 'Retainer', deliverables: 'Deliverables' };
export const LABELS = {
  driver: { customer: 'a customer or contract requirement', audit: 'an audit or certification date', board: 'the board or a regulator', ai: 'an AI rollout', incident: 'a recent incident', ahead: 'getting ahead of it' },
  operator: { self: 'your team runs it', self_help: 'your team runs it with help getting there', managed: '3HUE runs it with you', unsure: 'not decided yet' },
  timeline: { '90': 'within 90 days', quarter: 'this quarter', '6m': 'within six months', '12m': 'within twelve months', none: 'no fixed date' },
  accounts: { '1-3': '1 to 3 cloud accounts', '4-10': '4 to 10 cloud accounts', '10+': 'more than 10 cloud accounts' },
  entities: { '1': 'one entity', '2-5': '2 to 5 entities or business units', '6+': '6 or more entities' },
  ai: { yes: 'AI systems in production', planning: 'AI systems planned', no: 'no AI systems yet' },
  sector: { financial: 'financial services', health: 'healthcare', defense: 'defense industrial base', saas: 'software / SaaS', public: 'public sector or transit', other: 'another sector' },
  package: { retainer: 'Retainer, priced on included consulting hours', deliverables: 'Deliverables, priced on defined deliverables' },
};

export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

/** answers → quote */
export function buildQuote(a = {}) {
  const C = CATALOG;
  const fw = (a.frameworks || []).filter((f) => FRAMEWORKS[f]);
  const packs = fw.filter((f) => PACKS.includes(f));
  const extras = a.extras || [];
  const regulated = ['financial', 'health', 'defense'].includes(a.sector);
  const lane = a.operator === 'managed' ? 'managed' : a.operator === 'unsure' ? 'snapshot' : 'self';
  const lines = [], assumptions = [], next = [];
  const pkg = a.package === 'deliverables' ? 'deliverables' : 'retainer'; // a missing or unknown package prices as Retainer
  const progName = (p) => `${p.name.replace(/ \([A-Z]+\)$/, '')} — ${PACKAGE_NAMES[pkg]}`;
  const pkgNote = () => { if (lines.some((l) => PROGRAMS.includes(l.sku))) assumptions.push(`Program package: ${LABELS.package[pkg]}.`); };
  // the Vendor Compliance Program: Retainer per vendor at the standard tier; Deliverables up to 5 vendors a year, plus a monthly line for each further block of 5
  const vcp = (group, optional) => {
    if (!extras.includes('vendors') || !((a.vendors || 0) > 0)) return;
    const v = C.managed.programs.vcp, k = v.packages[pkg], n = Math.min(50, Math.max(1, +a.vendors || 1)), o = optional ? { optional: true } : {};
    if (pkg === 'retainer') {
      lines.push({ sku: 'vcp', group, name: progName(v), detail: k.line, cadence: `${n} vendor${n > 1 ? 's' : ''} at standard tier, per year`, monthly: Math.round(k.perVendorYear * n / 12), annual: k.perVendorYear * n, oneTime: 0, pub: false, qty: n, ...o });
      if (!optional) assumptions.push('Vendors priced at the standard tier; high and critical tiers are set when the vendor list is reviewed.');
      return;
    }
    lines.push({ sku: 'vcp', group, name: progName(v), detail: k.line, cadence: `up to ${k.vendors} vendors, per year`, monthly: k.monthly, annual: k.annual, oneTime: 0, pub: false, qty: Math.min(n, k.vendors), ...o });
    const b = Math.ceil((n - k.vendors) / k.block.vendors);
    if (b > 0) lines.push({ sku: 'vcp_block', group, name: `${progName(v)}, extra vendor block${b > 1 ? 's' : ''}`, detail: `Each further block adds up to ${k.block.vendors} vendors.`, cadence: `${b} block${b > 1 ? 's' : ''} of up to ${k.block.vendors} vendors, per month`, monthly: k.block.monthly * b, annual: k.block.monthly * b * 12, oneTime: 0, pub: false, qty: b, ...o });
  };

  // 1. the Client Vision plan: a line on self-run and Snapshot quotes; Managed by 3HUE includes the workspace, so a Managed quote has no plan line
  let plan = packs.length >= 2 ? 'multi' : packs.length === 1 ? 'assurance' : (lane === 'managed' ? 'assurance' : 'free');
  if (plan === 'free' && fw.length && lane !== 'snapshot') plan = 'assurance'; // EU AI Act or NIST only: still a program to run
  const P = C.plans[plan];
  if (lane !== 'managed') {
    lines.push({ sku: 'plan_' + plan, group: 'Client Vision', name: P.name, detail: P.line, cadence: plan === 'free' ? 'free' : 'per month, billed annually', monthly: P.monthly, annual: P.annual, oneTime: 0, pub: true });
    if (plan !== 'free') assumptions.push(`${P.name} billed annually (${money(P.annual)} a year); month to month is ${money(P.monthToMonth)}.`);
  }
  if (plan === 'assurance' && packs.length === 1) assumptions.push(`Governance pack: ${FRAMEWORKS[packs[0]]}.`);
  if (plan === 'multi') assumptions.push(`Governance packs in use: ${packs.map((p) => FRAMEWORKS[p]).join(', ')}; all six are included.`);

  // 2. add-ons
  if (a.ai === 'yes') { const x = C.addons.ai_signals; lines.push({ sku: 'ai_signals', group: 'Add-ons', name: x.name, detail: x.line, cadence: 'per month', monthly: x.monthly, annual: x.monthly * 12, oneTime: 0, pub: true }); }
  if (a.accounts === '4-10' || a.accounts === '10+') { const x = C.addons.capacity_plus; lines.push({ sku: 'capacity_plus', group: 'Add-ons', name: x.name, detail: x.line, cadence: 'per month', monthly: x.monthly, annual: x.monthly * 12, oneTime: 0, pub: true }); }
  if (a.accounts === '10+') assumptions.push('More than 10 cloud accounts or 10,000 resources: the allowance above Capacity+ is scoped on the call.');
  if (a.ai === 'planning') assumptions.push('AI Signals ($299 a month) can be switched on when the first AI system reaches production.');

  // 3. the Snapshot: in the totals when the answers ask for it (not decided yet, or help getting there); on every Managed quote and on
  //    an AI-driven self-run quote it is an optional line, outside the totals, listed last
  const wantsSnapshot = lane === 'snapshot' || a.operator === 'self_help';
  const offersSnapshot = !wantsSnapshot && (lane === 'managed' || a.driver === 'ai');
  const snapshotLine = (optional) => { const s = C.snapshot; lines.push({ sku: 'snapshot', group: optional ? 'Optional' : 'Start', name: s.name, detail: s.line, cadence: 'one time', monthly: 0, annual: 0, oneTime: s.fee, pub: true, note: lane === 'managed' ? s.credit : undefined, ...(optional ? { optional: true } : {}) }); };
  if (wantsSnapshot) snapshotLine(false);

  // 4. Managed by 3HUE: the seat (or the bundle) and the programs the answers call for, in the package the visitor chose; the bundle includes
  //    the Deliverables packages of ISP, RMP and CIRP whatever the choice, so it adds none of them
  if (lane === 'managed') {
    const bundle = a.entities === '6+' || (a.entities === '2-5' && (fw.length >= 2 || regulated));
    const seat = bundle ? C.managed.bundle : C.managed.seat;
    lines.push({ sku: bundle ? 'bundle' : 'seat', group: 'The seat', name: seat.name, detail: seat.line, cadence: 'per month' + (seat.from ? ', from' : ''), monthly: seat.monthly, annual: seat.monthly * 12, oneTime: 0, pub: false });
    const prog = (key) => { const p = C.managed.programs[key], k = p.packages[pkg]; lines.push({ sku: key, group: 'Managed programs', name: progName(p), detail: k.line, cadence: 'per month, billed annually', monthly: k.monthly, annual: k.annual, oneTime: 0, pub: false }); };
    if (!bundle && (fw.includes('iso27001') || fw.includes('iso27701') || a.driver === 'board' || a.driver === 'customer' || a.driver === 'audit')) prog('isp');
    if (!bundle && (a.driver === 'board' || a.driver === 'ahead' || extras.includes('board') || regulated)) prog('rmp');
    if (!bundle && (a.driver === 'incident' || extras.includes('ir') || regulated)) prog('cirp');
    vcp('Managed programs', false);
    pkgNote();
    if (extras.includes('engineering')) { const s = C.managed.programs.sea; lines.push({ sku: 'sea', group: 'Managed programs', name: s.name, detail: s.line, cadence: `${money(s.hourly)} an hour, scoped`, monthly: 0, annual: 0, oneTime: 0, pub: false, scoped: true }); }
    assumptions.push('The Client Vision workspace is included in Managed by 3HUE; there is no separate plan to pay for.');
    if (seat.from) assumptions.push('The seat is a starting price; the operating plan sets the cadence and the final figure.');
    next.push('Book a 15-min call about the vCISO seat with this page attached; the operating plan and runbooks are drafted from your answers.', 'The Snapshot is optional; if you want it, it runs in your own tenant in ten business days.', 'The governance programs start by runbook once the plan is signed' + (extras.includes('engineering') ? '; Security Engineering & Architecture starts once it is scoped on a call.' : '.'));
  } else {
    if (extras.includes('ir')) { const p = C.fixed.ir_playbook, t = C.fixed.ttx; lines.push({ sku: 'ir_playbook', group: 'Fixed-fee services', name: p.name, detail: p.line, cadence: 'one time', monthly: 0, annual: 0, oneTime: p.oneTime, pub: false }); lines.push({ sku: 'ttx', group: 'Fixed-fee services', name: t.name, detail: t.line, cadence: 'one time', monthly: 0, annual: 0, oneTime: t.oneTime, pub: false }); }
    vcp('Optional managed program', true);
    pkgNote();
    if (extras.includes('engineering')) { const s = C.managed.programs.sea; lines.push({ sku: 'sea', group: 'Optional', name: s.name, detail: s.line, cadence: `${money(s.hourly)} an hour, scoped`, monthly: 0, annual: 0, oneTime: 0, pub: false, scoped: true, optional: true }); }
    if (lane === 'snapshot') next.push('Book a 15-min call about the Snapshot; the Snapshot itself takes ten business days and leaves you the read, the plan and your own tenant.', 'Pick the lane from the plan: keep running it in Client Vision, or hand it to 3HUE.');
    else next.push('Request a free workspace; 3HUE sets it up within one business day of the request, then you connect the first cloud account.', plan === 'free' ? 'Turn on Assurance when you are ready to run a program.' : `Request ${P.name}; it is set up within one business day of the request.`, wantsSnapshot ? 'Book a 15-min call about the Snapshot, which sets the 90-day plan with 3HUE.' : offersSnapshot ? 'Optionally, book a 15-min call about the Snapshot, which sets the 90-day plan with 3HUE.' : 'Book a 15-minute call if you want a second pair of eyes on scope.');
  }
  if (offersSnapshot) snapshotLine(true);
  if (a.timeline === '90') assumptions.push('A 90-day target: the first scan, the gap register and the plan land in the first two weeks.');
  assumptions.push(`Prices are ${C.version} prices, subject to change; the price is fixed in the signed order form or statement of work.`);

  const totals = lines.reduce((t, l) => ({ monthly: t.monthly + (l.optional ? 0 : l.monthly), annual: t.annual + (l.optional ? 0 : l.annual), oneTime: t.oneTime + (l.optional ? 0 : l.oneTime) }), { monthly: 0, annual: 0, oneTime: 0 });
  const credit = lane === 'managed' && wantsSnapshot ? C.snapshot.fee : 0;
  const laneName = lane === 'managed' ? 'Managed by 3HUE' : lane === 'snapshot' ? 'Not decided yet' : 'Run it yourself';
  const headline = lane === 'managed' ? 'The CISO seat, filled, with the programs your answers call for.' : lane === 'snapshot' ? 'Start with the Snapshot. Decide the lane with the plan in hand.' : `Run it yourself on ${P.name}.`;
  return { lane, laneName, headline, plan, lines, totals, credit, assumptions, next, frameworks: fw.map((f) => FRAMEWORKS[f]), gatedCount: lines.filter((l) => !l.pub).length };
}

/** whether the answers put an ISP, RMP, CIRP or VCP line on the quote; the builder asks for the package only then */
export function needsPackage(a = {}) {
  return buildQuote({ ...a, package: undefined }).lines.some((l) => PROGRAMS.includes(l.sku));
}

/** a short summary for the live panel and the notification email; planName is null on a Managed quote, which includes the workspace */
export function summarize(q) {
  const pubMonthly = q.lines.filter((l) => l.pub && !l.optional).reduce((s, l) => s + l.monthly, 0);
  const pubOnce = q.lines.filter((l) => l.pub && !l.optional).reduce((s, l) => s + l.oneTime, 0);
  return { laneName: q.laneName, planName: q.lane === 'managed' ? null : CATALOG.plans[q.plan].name, items: q.lines.map((l) => l.name), pubMonthly, pubOnce, monthly: q.totals.monthly, annual: q.totals.annual, oneTime: q.totals.oneTime, gatedCount: q.gatedCount };
}
