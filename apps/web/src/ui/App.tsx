import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, Code2, Folder, Library, MessageSquare, MoreHorizontal, PanelLeftClose, PanelsTopLeft, Paperclip, Plus, Puzzle, Search, Settings2, Sparkles, Mic, Square } from 'lucide-react';
type Project = { id: string; slug: string; name: string; path: string };
type Mode = 'codex' | 'fake';
const primary = [{ label: 'New chat', icon: MessageSquare }, { label: 'Apps', icon: PanelsTopLeft }, { label: 'Library', icon: Library }, { label: 'Plugins', icon: Puzzle }];
export function App() {
  const [projects, setProjects] = useState<Project[]>([]); const [selected, setSelected] = useState<Project | null>(null);
  const [collapsed, setCollapsed] = useState(true); const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState(''); const [prompt, setPrompt] = useState(''); const [section, setSection] = useState('New chat');
  const [notice, setNotice] = useState('Local workspace ready.');
  const [mode, setMode] = useState<Mode>('codex'); const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState(''); const [activity, setActivity] = useState<string[]>([]);
  const sourceRef = useRef<EventSource | null>(null);
  async function refresh() { try { const r = await fetch('/api/projects'); const d = await r.json(); setProjects(d.projects || []); } catch { setNotice('The local API is offline. Start MycoMind with ./run.sh.'); } }
  useEffect(() => { void refresh(); return () => sourceRef.current?.close(); }, []);
  async function createProject(e: React.FormEvent) { e.preventDefault(); if (!name.trim()) return; const r = await fetch('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) }); const d = await r.json(); if (!r.ok) { setNotice(d.error || 'Project creation failed.'); return; } setProjects(p => [d.project, ...p]); setSelected(d.project); setName(''); setShowCreate(false); setSection('Projects'); setActivity([]); setNotice('Project folder created with its own initial Git checkpoint.'); }
  function appendActivity(line: string) { setActivity(items => [...items.slice(-39), line]); }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!prompt.trim() || activeRunId) return;
    if (!selected) { setNotice('Create or select a project before asking MycoMind to build.'); return; }
    setActivity([]); setRunStatus('queued'); setNotice(mode === 'fake' ? 'Starting deterministic pipeline test…' : 'Starting Codex agent…');
    try {
      const response = await fetch('/api/projects/' + selected.id + '/runs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, mode }) });
      const data = await response.json();
      if (!response.ok) { setNotice(data.error || 'Could not start run.'); setRunStatus('failed'); return; }
      const runId = data.run.id as string; setActiveRunId(runId); setPrompt('');
      const source = new EventSource('/api/runs/' + runId + '/events'); sourceRef.current = source;
      source.addEventListener('run.status', (event) => { const value = JSON.parse((event as MessageEvent).data); setRunStatus(value.status); setNotice('Run ' + value.status + '.'); });
      source.addEventListener('message', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity(value.text); });
      source.addEventListener('command', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Command ' + value.status + ': ' + value.command); if (value.output) appendActivity(value.output); });
      source.addEventListener('file_change', (event) => { const value = JSON.parse((event as MessageEvent).data); for (const change of value.changes || []) appendActivity('File ' + change.kind + ': ' + change.path); });
      source.addEventListener('agent.error', (event) => { const value = JSON.parse((event as MessageEvent).data); appendActivity('Error: ' + value.message); });
      source.addEventListener('run.finished', (event) => { const value = JSON.parse((event as MessageEvent).data); setRunStatus(value.status); setNotice(value.note || 'Run ' + value.status + '.'); setActiveRunId(null); source.close(); });
      source.onerror = () => { if (source.readyState === EventSource.CLOSED) { setActiveRunId(null); setNotice('Run event stream closed. Check the run status before retrying.'); } };
    } catch { setNotice('Could not connect to the local run service.'); setRunStatus('failed'); setActiveRunId(null); }
  }
  async function cancelActiveRun() { if (!activeRunId) return; const id = activeRunId; const response = await fetch('/api/runs/' + id + '/cancel', { method: 'POST' }); if (response.ok) setNotice('Cancellation requested…'); else setNotice('This run is no longer active.'); }
  return <div className={'shell ' + (collapsed ? 'nav-collapsed' : '')}>
    <aside className="sidebar" onMouseEnter={() => setCollapsed(false)} onMouseLeave={() => setCollapsed(true)}>
      <div className="brand-row"><div className="brand-mark">m</div><span className="brand-name">mycomind</span><button className="icon-quiet collapse" onClick={() => setCollapsed(v => !v)} aria-label="Toggle sidebar"><PanelLeftClose size={16}/></button></div>
      <nav className="primary-nav">{primary.map(({label,icon:Icon}) => <button key={label} className={'nav-item ' + (section===label?'active':'')} onClick={() => { setSection(label); if (label==='New chat') setSelected(null); }} title={label}><Icon size={17}/><span>{label}</span></button>)}</nav>
      <div className="nav-divider"/>
      <section className="nav-group"><button className="group-title" onClick={() => setSection('Projects')}><span>Projects</span><ChevronDown size={13}/></button><button className="nav-item new-project" onClick={() => setShowCreate(true)} title="New project"><Plus size={16}/><span>New project</span></button><div className="project-list">{projects.map(p => <button key={p.id} className={'project-item ' + (selected?.id===p.id?'selected':'')} onClick={() => { setSelected(p); setSection('Projects'); setActivity([]); }} title={p.name}><Folder size={15}/><span>{p.name}</span></button>)}</div></section>
      <section className="nav-group recent-group"><div className="group-title static">Recent conversations</div><div className="empty-recent">Conversations will appear here.</div></section>
      <div className="sidebar-bottom"><button className="nav-item settings-item" onClick={() => setSection('Settings')}><Settings2 size={16}/><span>Settings</span></button><div className="local-status"><i/><span>Local workspace</span></div></div>
    </aside>
    <main className="main-area"><header className="topbar"><div className="crumb">{selected ? selected.name : section}</div><div className="top-actions"><span className="local-chip"><i/> Local only</span><button className="icon-quiet" title="Search"><Search size={16}/></button><button className="icon-quiet" title="More"><MoreHorizontal size={17}/></button></div></header>
      <div className="conversation-area">{section==='Plugins'?<div className="empty-state"><Puzzle size={25}/><h1>Plugins</h1><p>Plugin discovery and MCP server management will be added after the real build-and-verify loop works.</p></div>:section==='Library'?<div className="empty-state"><Library size={25}/><h1>Library</h1><p>Reusable engines, components and imported repository references will be organized here.</p></div>:selected?<div className="project-column"><div className="project-welcome"><div className="project-icon-large"><Code2 size={22}/></div><h1>{selected.name}</h1><p>Describe the next feature you want to build. MycoMind will stream agent activity here.</p><div className="project-path">{selected.path}</div>{runStatus&&<div className="run-status">Latest run: <b>{runStatus}</b></div>}</div>{activity.length>0&&<div className="run-feed">{activity.map((line,index)=><div className="run-line" key={index}>{line}</div>)}</div>}</div>:<div className="welcome"><div className="welcome-mark"><Sparkles size={24}/></div><h1>What are we building?</h1><p>One workspace for creating applications and reusing proven capabilities.</p><div className="starter-grid"><button onClick={() => setShowCreate(true)}><Code2 size={17}/><b>Build an application</b><small>Start a project from a prompt</small></button><button onClick={() => setSection('Library')}><Library size={17}/><b>Reuse an engine</b><small>Start with existing components</small></button><button onClick={() => setSection('Plugins')}><Puzzle size={17}/><b>Connect a capability</b><small>Explore integrations and tools</small></button></div></div>}</div>
      <div className="composer-dock"><form className="composer" onSubmit={submit}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder={selected?'Message ' + selected.name + '…':'Select a project to build…'} rows={1}/><div className="composer-tools"><div className="composer-left"><button type="button" className="icon-quiet" title="Attach files"><Paperclip size={16}/></button><button type="button" className="mode-switch" onClick={()=>setMode(v=>v==='codex'?'fake':'codex')} title="Switch between real Codex and deterministic fake test">{mode==='codex'?'Codex':'Fake test'}</button><span className="composer-context">{selected?selected.name:'No project selected'}</span></div><div className="composer-right"><button type="button" className="icon-quiet" title="Voice input"><Mic size={16}/></button>{activeRunId?<button type="button" className="cancel-run" onClick={cancelActiveRun} title="Cancel run"><Square size={13}/></button>:<button type="submit" className="send-button" aria-label="Send" disabled={!prompt.trim()}><ArrowUp size={17}/></button>}</div></div></form><div className="composer-caption">{notice}</div></div>
    </main>
    {showCreate&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowCreate(false)}}><form className="modal" onSubmit={createProject}><h2>Create a project</h2><p>A new project folder and Git checkpoint will be created in this local workspace.</p><input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Project name"/><div className="modal-actions"><button type="button" className="text-button" onClick={()=>setShowCreate(false)}>Cancel</button><button className="primary-button" type="submit">Create project</button></div></form></div>}
  </div>;
}
