import Cell from "./Cell";
import { BoardShape, EmptyCell, LineClearEffect } from "../types";
import { useEffect } from "react";

interface Props {
  currentBoard: BoardShape;
  isDropping: boolean;
  moveShapeDown: () => void;
  dropInterval: number;
  tetrominoCellClassName: string;
  clearEffect?: LineClearEffect | null;
}

function Board({
  currentBoard,
  isDropping,
  moveShapeDown,
  dropInterval,
  tetrominoCellClassName,
  clearEffect,
}: Props) {
  useEffect(() => {
    const interval = setInterval(() => {
      if (isDropping) {
        moveShapeDown();
      }
    }, dropInterval);

    return () => {
      clearInterval(interval);
    };
  }, [isDropping, moveShapeDown, dropInterval]);

  return (
    <div
      className={`board${clearEffect?.style === "modern" && clearEffect.isTetris ? " board-is-shaking" : ""}`}
    >
      {currentBoard.map((row, rowIndex) => (
        <div className="row" key={`${rowIndex}`}>
          {row.map((cell, colIndex) => (
            <Cell
              key={`${rowIndex}-${colIndex}`}
              type={cell}
              className={
                cell !== EmptyCell.Empty
                  ? `${tetrominoCellClassName} committed` // Apply both classes
                  : ""
              }
            />
          ))}
        </div>
      ))}
      {clearEffect?.rows.map(({ index, cells }) => (
        <div
          aria-hidden="true"
          className={`line-clear-row line-clear-${clearEffect.style}`}
          key={`${clearEffect.id}-${index}`}
          style={{ top: `${(index / 20) * 100}%` }}
        >
          {cells.map((cell, columnIndex) => (
            <Cell
              key={`${clearEffect.id}-${index}-${columnIndex}`}
              type={cell}
              className="clear-cell"
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export default Board;
