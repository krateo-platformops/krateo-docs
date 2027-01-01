import {useEffect, useRef, useState, type ReactNode} from 'react';
import clsx from 'clsx';

const SPECIALISTS = ['Blueprints', 'Installation', 'Sign-in', 'Portal', 'Portal data', 'Logs and metrics', 'Incidents'];
/** An alert goes straight to its specialist, without Agentiko in between. */
type Example = {question: string; to: string; direct?: boolean; steps: [string, string][]};
const EXAMPLES: Example[] = [
  {question: "Why isn't my order ready?", to: 'Blueprints', steps: [
    ['You ask', 'in the chat, next to the page you have open.'], ['Agentiko picks', 'the specialist for blueprints.'],
    ['The specialist reads', 'the order, its conditions and the latest events.'], ['You decide', 'It names the part that fails and the value to correct. You change the order.']]},
  {question: 'An alert says a container keeps restarting', to: 'Incidents', direct: true, steps: [
    ['An alert fires', 'and opens an incident.'], ['The incident goes', 'straight to the specialist for incidents.'],
    ['The specialist reads', 'logs, events and the state of the parts involved.'], ['You decide', 'The incident shows the cause and a plan. You read it, and run the fix.']]},
  {question: 'Make a blueprint for a web app with a cache', to: 'Blueprints', steps: [
    ['You describe', 'the service in your own words.'], ['Agentiko picks', 'the specialist for blueprints.'],
    ['The specialist writes', 'the chart, renders it and checks the result.'], ['You decide', 'You look at the draft and press Publish. Somebody reviews the change request and merges it.']]},
  {question: "Why can't Anna sign in?", to: 'Sign-in', steps: [
    ['You ask', 'in the chat.'], ['Agentiko picks', 'the specialist for sign-in.'],
    ['The specialist reads', 'the sign-in settings in the cluster.'], ['You decide', 'It names the likely cause in the settings, with its sources. You change the setting.']]},
];

type Point = [number, number];

/** The way of a question from the person to one specialist. Drawn at its real width, so that the text keeps its size. */
function Picture({width, example}: {width: number; example: Example}): ReactNode {
  const small = width < 560;
  const height = small ? 440 : 340;
  const center: Point = small ? [width / 2, 112] : [width * 0.38, height / 2];
  const start: Point = small ? [width / 2, 22] : [52, height / 2];
  const points = SPECIALISTS.map((_, i): Point => {
    if (small) return [width * (i % 2 ? 0.76 : 0.26), 226 + Math.floor(i / 2) * 58];
    const t = (i / (SPECIALISTS.length - 1) - 0.5) * 2;
    return [width * 0.72 - Math.abs(t) * width * 0.05, height / 2 + t * (height / 2 - 20)];
  });
  const line = ([x1, y1]: Point, [x2, y2]: Point): string => small ? `M${x1} ${y1}L${x2} ${y2}` : `M${x1} ${y1}C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`;
  const chosen = SPECIALISTS.indexOf(example.to);
  const goal = points[chosen];
  // On a phone the way of an alert runs along the left edge, clear of the names.
  const around = small ? `M${start[0]} ${start[1]}C${width * 0.1} ${start[1]} 8 80 8 ${goal[1] - 90}S10 ${goal[1]} ${goal[0]} ${goal[1]}` : `M${start[0]} ${start[1]}C${width * 0.25} ${height * 1.05} ${width * 0.5} ${height * 0.95} ${goal[0]} ${goal[1]}`;
  const from = example.direct ? 'Alert' : 'You';
  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={example.direct ? `An alert goes straight to the specialist for ${example.to}` : `The question goes from you to Agentiko, and from there to the specialist for ${example.to}`}>
      {!small && points.map((p, i) => <path key={SPECIALISTS[i]} className="thin" d={line(center, p)} />)}
      {example.direct ? <path className="way" d={around} /> : <><path className="way" d={line(start, center)} /><path className="way" d={line(center, goal)} /></>}
      <circle className="agentiko" cx={center[0]} cy={center[1]} r={small ? 56 : 74} />
      <text className="agentiko-name" x={center[0]} y={center[1] + 6} textAnchor="middle">Agentiko</text>
      {small ? <rect className="white" x={start[0] - 36} y={4} width={72} height={36} rx={18} /> : <circle className="white" cx={start[0]} cy={start[1]} r={36} />}
      <text className="from" x={start[0]} y={start[1] + 6} textAnchor="middle">{from}</text>
      {points.map(([x, y], i) => (
        <g key={SPECIALISTS[i]} className={clsx('specialist', i === chosen && 'chosen')}>
          <circle className="white" cx={x} cy={y} r={i === chosen ? 14 : 8} />
          {i === chosen && <circle className="dot" cx={x} cy={y} r={6} />}
          <text x={small ? x : x + 24} y={small ? y + 31 : y + 5} textAnchor={small ? 'middle' : 'start'}>{SPECIALISTS[i]}</text>
        </g>
      ))}
    </svg>
  );
}

/** Pick an example question and see who does what. */
export default function AgentikoPath(): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const [chosen, setChosen] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.max(260, Math.round(e.contentRect.width))));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const example = EXAMPLES[chosen];
  return (
    <div className="agentiko-path">
      <p><b>Pick an example and follow it</b></p>
      <div className="agentiko-path__ask" role="group" aria-label="Examples">
        {EXAMPLES.map((e, i) => <button key={e.question} type="button" aria-pressed={i === chosen} onClick={() => setChosen(i)}>{e.question}</button>)}
      </div>
      <div ref={box}><Picture width={width} example={example} /></div>
      <ol aria-live="polite">{example.steps.map(([who, what]) => <li key={who}><b>{who}</b> {what}</li>)}</ol>
    </div>
  );
}
