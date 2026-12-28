/**
 * Fila de desenho das miniaturas: uma por quadro, a mais perto do centro da tela primeiro.
 * Montar várias artes no mesmo quadro segura a rolagem e a digitação; uma de cada vez deixa
 * o navegador responder entre elas.
 */
type Job = { el: Element | null; run: () => void };

const jobs = new Set<Job>();
let scheduled = false;

function distance(el: Element | null): number {
  if (!el) return 0;
  const box = el.getBoundingClientRect();
  return Math.abs(box.top + box.height / 2 - window.innerHeight / 2);
}

/** A tarefa mais perto do centro da tela; em empate, a que entrou antes. */
function nearestJob<T extends { el: Element | null }>(list: Iterable<T>, far: (el: Element | null) => number): T | undefined {
  let best: T | undefined;
  let bestDistance = Infinity;
  for (const job of list) {
    const d = far(job.el);
    if (d < bestDistance) {
      best = job;
      bestDistance = d;
    }
  }
  return best;
}

function pump() {
  scheduled = false;
  const job = nearestJob(jobs, distance);
  if (!job) return;
  jobs.delete(job);
  schedule();
  job.run();
}

function schedule() {
  if (scheduled || !jobs.size) return;
  scheduled = true;
  requestAnimationFrame(pump);
}

/** Entra na fila; a função devolvida tira da fila. */
export function takeTurn(el: Element | null, run: () => void): () => void {
  const job: Job = { el, run };
  jobs.add(job);
  schedule();
  return () => void jobs.delete(job);
}
