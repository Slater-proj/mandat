import { render } from 'preact';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/figtree';
import './styles.css';
import { closeInfo, cmd, comeBack, fire, notify, S, setPanel, setTool } from './state.ts';
import { App } from './ui/app.tsx';
import { Sound } from './view/sound.ts';
import { View } from './view/view.ts';

export const view = new View(document.getElementById('view') as HTMLCanvasElement);
new Sound(() => ({ x: view.target.x, y: view.target.z, zoom: view.zoom }));
render(<App view={view} />, document.getElementById('ui')!);
comeBack();
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (S.tool) setTool(null);
    else if (S.agent || S.building || S.street >= 0 || S.lorry) closeInfo();
    else if (S.panel) setPanel(S.panel);
    else if (S.status === 'live') {
      S.menu = !S.menu;
      notify();
    }
  }
});
// Exposed for end-to-end tests and debugging.
Object.assign(window, { mandat: { S, cmd, view, fire } });
