import { render } from 'preact';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './styles.css';
import { App } from './ui/app.tsx';
import { View } from './view/view.ts';
import { S, cmd, setPanel, setTool } from './state.ts';

export const view = new View(document.getElementById('view') as HTMLCanvasElement);
render(<App view={view} />, document.getElementById('ui')!);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (S.tool) setTool(null); else if (S.panel) setPanel(S.panel); } });
// Accès pour les tests de bout en bout et le débogage.
Object.assign(window, { mandat: { S, cmd, view } });
