import { Outlet } from 'react-router-dom';
import CommandPalette from '@/components/ui/CommandPalette';

export default function App() {
  return (
    <>
      <Outlet />
      <CommandPalette />
    </>
  );
}
