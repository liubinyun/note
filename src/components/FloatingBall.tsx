import { useEffect, useRef, useState } from 'react';
import { Check, CheckSquare, X } from 'lucide-react';

export function FloatingBall() {
  const [todoCount, setTodoCount] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    lastScreenX: number;
    lastScreenY: number;
    startScreenX: number;
    startScreenY: number;
  }>({
    active: false,
    moved: false,
    lastScreenX: 0,
    lastScreenY: 0,
    startScreenX: 0,
    startScreenY: 0,
  });

  useEffect(() => {
    let mounted = true;
    const loadInitial = async () => {
      const data = await window.devNoteAPI?.loadData();
      if (!mounted || !data) return;
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      const count = data.tasks.filter((t) => !t.completed && t.date <= today).length;
      setTodoCount(count);
    };
    void loadInitial();

    const offCount = window.devNoteAPI?.onTodoCountChange((count) => {
      setTodoCount(count);
    });
    const offPanel = window.devNoteAPI?.onPanelVisibilityChange((visible) => {
      setPanelOpen(visible);
    });

    return () => {
      mounted = false;
      offCount?.();
      offPanel?.();
    };
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const st = dragStateRef.current;
      if (!st.active) return;

      const dx = e.screenX - st.lastScreenX;
      const dy = e.screenY - st.lastScreenY;
      const totalDist = Math.hypot(e.screenX - st.startScreenX, e.screenY - st.startScreenY);

      if (totalDist > 4) {
        st.moved = true;
        setDragging(true);
      }

      if (st.moved && (dx !== 0 || dy !== 0)) {
        st.lastScreenX = e.screenX;
        st.lastScreenY = e.screenY;
        void window.devNoteAPI?.moveBallBy(dx, dy);
      }
    };

    const handleMouseUp = () => {
      const st = dragStateRef.current;
      if (!st.active) return;
      const wasMoved = st.moved;
      st.active = false;
      st.moved = false;
      setDragging(false);

      if (wasMoved) {
        void window.devNoteAPI?.snapBallToEdge();
      } else {
        void window.devNoteAPI?.togglePanel();
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      moved: false,
      lastScreenX: e.screenX,
      lastScreenY: e.screenY,
      startScreenX: e.screenX,
      startScreenY: e.screenY,
    };
  };

  return (
    <div className="w-full h-full flex items-center justify-center bg-transparent select-none overflow-hidden">
      <div
        onMouseDown={handleMouseDown}
        title={
          panelOpen
            ? '点击收起每日便签 · 拖动可调整位置'
            : `DevNote 每日便签（待办 ${todoCount} 条）· 点击展开 / 拖动贴边`
        }
        className={`relative w-[52px] h-[52px] rounded-full flex items-center justify-center transition-all duration-200 ${
          dragging ? 'scale-95 cursor-grabbing' : 'hover:scale-105 cursor-pointer'
        }`}
        style={{
          background: panelOpen
            ? 'linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)'
            : 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
          boxShadow: panelOpen
            ? '0 6px 20px rgba(37, 99, 235, 0.45), inset 0 1px 1px rgba(255,255,255,0.4)'
            : '0 6px 18px rgba(15, 23, 42, 0.22), 0 1px 4px rgba(15, 23, 42, 0.12)',
          border: panelOpen
            ? '1.5px solid rgba(255, 255, 255, 0.4)'
            : '1.5px solid rgba(226, 232, 240, 0.95)',
        }}
      >
        {/* 内部中心图标 */}
        {panelOpen ? (
          <X className="w-5 h-5 text-white stroke-[2.6]" />
        ) : (
          <CheckSquare className="w-5 h-5 text-blue-600 stroke-[2.3]" />
        )}

        {/* 右上角待办数 / 已清零角标 */}
        {todoCount > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-none flex items-center justify-center shadow-md border-2 border-white">
            {todoCount > 99 ? '99+' : todoCount}
          </span>
        ) : (
          <span className="absolute -top-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md border-2 border-white">
            <Check className="w-2.5 h-2.5 stroke-[3.5]" />
          </span>
        )}
      </div>
    </div>
  );
}
