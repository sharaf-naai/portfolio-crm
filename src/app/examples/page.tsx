"use client";

import { useState } from "react";
import { ActivityList, Badge, Button, Card, Chart, DataRow, Dialog, EmptyState, Input, MetricCard, Search, Select, Skeleton, StageBadge, Table, Tabs, Toast, WorkspaceShell } from "@/components/ui";

const stages = ["New", "Qualified", "Proposal", "Won", "Lost"];

export default function Examples() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [view, setView] = useState("Table");
  const [query, setQuery] = useState("");
  const filtered = stages.filter(stage => stage.toLowerCase().includes(query.trim().toLowerCase()));
  return <WorkspaceShell agency="Design system" name="Example user" role="Preview"
    navigation={[{href:"/examples",label:"Components"},{href:"#controls",label:"Controls"},{href:"#states",label:"States"}]}>
    <div className="stack">
      <div className="page-head"><h1>Component library</h1><Badge tone="lav">Fictional examples only</Badge></div>
      <div className="grid">
        <Card className="feature stack">
          <span className="eyebrow">Agenda</span>
          <h2>Creative review</h2>
          <div><Button variant="dark" onClick={() => setOpen(true)}>Preview dialog</Button></div>
        </Card>
        <MetricCard label="Stage labels" value={stages.length} tone="mint">From the sample palette</MetricCard>
        <Card><Chart title="Label length">
          {stages.map(stage => <DataRow key={stage}><StageBadge stage={stage} /><meter min={0} max={10} value={stage.length} aria-label={stage + " letters"} />{stage.length}</DataRow>)}
        </Chart></Card>
      </div>
      <Card id="controls" className="stack">
        <div className="page-head">
          <h2>Stage palette</h2>
          <Tabs label="Display" value={view} options={["Table","Board"]} onChange={setView} />
        </div>
        <Search label="Filter labels" value={query} onChange={e => setQuery(e.target.value)} />
        {!filtered.length ? <EmptyState title="No matching labels"><Button onClick={() => setQuery("")}>Clear filter</Button></EmptyState>
          : view === "Table" ? <Table label="Stage palette">
            <thead><tr><th>Stage name</th><th>Badge</th><th>Letters</th><th>Example action</th></tr></thead>
            <tbody>{filtered.map(stage => <tr key={stage}><td>{stage}</td><td><StageBadge stage={stage} /></td><td>{stage.length}</td><td><Button variant="secondary" onClick={() => setQuery(stage)}>Filter to {stage}</Button></td></tr>)}</tbody>
          </Table> : <div className="grid">{filtered.map(stage => <div className="event" key={stage}><StageBadge stage={stage} /></div>)}</div>}
      </Card>
      <Card id="states" className="stack"><h2>States and activity</h2><Skeleton />
        <ActivityList><li>Sample meeting scheduled</li><li>Sample proposal approved</li></ActivityList>
      </Card>
    </div>
    <Dialog title="Preview controls" open={open} onClose={() => setOpen(false)}>
      <form className="stack" onSubmit={event => {
        event.preventDefault();
        setOpen(false);
        setMessage("Preview complete. No data saved.");
      }}>
        <Input label="Sample title" required />
        <Select label="Sample stage">{stages.map(stage => <option key={stage}>{stage}</option>)}</Select>
        <Button type="submit">Test notification</Button>
      </form>
    </Dialog>
    <Toast message={message} onClose={() => setMessage("")} />
  </WorkspaceShell>;
}
