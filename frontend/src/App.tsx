import { Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { LiveView } from "@/pages/LiveView";
import { RosterView } from "@/pages/RosterView";

function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<LiveView />} />
        <Route path="/roster" element={<RosterView />} />
      </Route>
    </Routes>
  );
}

export default App;
