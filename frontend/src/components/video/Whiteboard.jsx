import React, { useRef, useState, useEffect } from 'react';
import { Eraser, RotateCcw, Palette } from 'lucide-react';

export const Whiteboard = ({ socket, roomId }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#C8802E'); // Brand primary default
  const [lineWidth, setLineWidth] = useState(3);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Handle incoming peer strokes
    const handleReceiveStroke = (data) => {
      ctx.beginPath();
      ctx.moveTo(data.x0, data.y0);
      ctx.lineTo(data.x1, data.y1);
      ctx.strokeStyle = data.color;
      ctx.lineWidth = data.lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    };

    const handleClear = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    if (socket) {
      socket.on('receive_whiteboard_stroke', handleReceiveStroke);
      socket.on('receive_whiteboard_clear', handleClear);
    }

    return () => {
      if (socket) {
        socket.off('receive_whiteboard_stroke', handleReceiveStroke);
        socket.off('receive_whiteboard_clear', handleClear);
      }
    };
  }, [socket]);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clientX = e.clientX || (e.touches && e.touches[0].clientX);
    const clientY = e.clientY || (e.touches && e.touches[0].clientY);

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startDrawing = (e) => {
    const { x, y } = getCoordinates(e);
    setIsDrawing(true);
    setLastPos({ x, y });
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const { x, y } = getCoordinates(e);
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    ctx.beginPath();
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Broadcast stroke to peer
    if (socket) {
      socket.emit('whiteboard_stroke', {
        roomId,
        strokeData: {
          x0: lastPos.x,
          y0: lastPos.y,
          x1: x,
          y1: y,
          color,
          lineWidth,
        },
      });
    }

    setLastPos({ x, y });
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearBoard = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (socket) {
      socket.emit('whiteboard_clear', { roomId });
    }
  };

  const colors = ['#111111', '#C8802E', '#34A853', '#e11d48', '#3b82f6', '#999999'];

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-[#E8E8E8] overflow-hidden shadow-sm">
      {/* Toolbar */}
      <div className="p-3 bg-[#F7F7F7] border-b border-[#E8E8E8] flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Colors */}
        <div className="flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-[#999999]" />
          {colors.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              className={`w-6 h-6 rounded-full border-2 transition ${
                color === c ? 'scale-110 border-[#111111]' : 'border-transparent'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        {/* Brush Size */}
        <div className="flex items-center gap-2">
          <span className="text-[#999999] font-medium">الحجم:</span>
          <input
            type="range"
            min="1"
            max="12"
            value={lineWidth}
            onChange={(e) => setLineWidth(Number(e.target.value))}
            className="w-20 accent-[#C8802E]"
          />
        </div>

        {/* Clear Button */}
        <button
          onClick={clearBoard}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold transition border border-rose-200"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>مسح</span>
        </button>
      </div>

      {/* Canvas */}
      <div className="flex-1 relative bg-white touch-none">
        <canvas
          ref={canvasRef}
          width={800}
          height={600}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="w-full h-full cursor-crosshair"
        />
      </div>
    </div>
  );
};
