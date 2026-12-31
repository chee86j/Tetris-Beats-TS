import { useCallback, useEffect, useRef, useState } from "react";
import {
  Block,
  BlockShape,
  BoardShape,
  EmptyCell,
  SHAPES,
  GhostBlock,
  LineClearEffect,
  LineClearStyle,
} from "../types";
import { useInterval } from "./useInterval";
import {
  useTetrisBoard,
  hasCollisions,
  BOARD_HEIGHT,
  getEmptyBoard,
  getRandomBlock,
} from "./useTetrisBoard";
import { toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

enum TickSpeed {
  Normal = 1000,
  Sliding = 100,
  Fast = 50,
}

function getTickSpeedForLevel(level: number): number {
  if (level === 0) return TickSpeed.Normal;
  // Gravity Formula for Tetris from https://harddrop.com/wiki/Tetris_Worlds
  const time = (0.8 - (level - 1) * 0.007) ** (level - 1);
  return time * 1000;
}

function generateNextBlocks(numBlocks: number): Block[] {
  const blocks: Block[] = [];
  for (let i = 0; i < numBlocks; i++) {
    const block = getRandomBlock();
    blocks.push(block);
  }
  return blocks;
}

export function useTetris(lineClearStyle: LineClearStyle = "traditional") {
  const [score, setScore] = useState(0);
  const [upcomingBlocks, setUpcomingBlocks] = useState<Block[]>([]);
  const [isCommitting, setIsCommitting] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tickSpeed, setTickSpeed] = useState<TickSpeed | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isDropping, setIsDropping] = useState(true);
  const [heldBlock, setHeldBlock] = useState<Block | null>(null);
  const [linesCleared, setLinesCleared] = useState(0);
  const [totalLinesCleared, setTotalLinesCleared] = useState(0);
  const [currentLevel, setCurrentLevel] = useState(0);
  const [isPressingDown, setIsPressingDown] = useState(false);
  const [clearEffect, setClearEffect] = useState<LineClearEffect | null>(null);
  const clearEffectId = useRef(0);

  const [
    { board, droppingRow, droppingColumn, droppingBlock, droppingShape },
    dispatchBoardState,
  ] = useTetrisBoard();

  const swapWithHold = useCallback(() => {
    if (!isPlaying) return;

    const newHeldBlock = droppingBlock;
    dispatchBoardState({
      type: "swap",
      block: heldBlock === null ? undefined : heldBlock,
    });
    setHeldBlock(newHeldBlock);
  }, [dispatchBoardState, isPlaying, droppingBlock, heldBlock]);

  const startGame = useCallback(() => {
    const startingBlocks = generateNextBlocks(6);
    setScore(0);
    setLinesCleared(0);
    setTotalLinesCleared(0);
    setUpcomingBlocks(startingBlocks);
    setIsCommitting(false);
    setIsPlaying(true);
    setTickSpeed(TickSpeed.Normal);
    setGameOver(false);
    setCurrentLevel(0);
    dispatchBoardState({ type: "start" });
    setHeldBlock(null);
    setClearEffect(null);
  }, [dispatchBoardState]);

  const pressDown = useCallback(() => {
    setIsPressingDown(true);
  }, []);

  const releaseDown = useCallback(() => {
    setIsPressingDown(false);
  }, []);

  useEffect(() => {
    const newCurrentLevel = Math.floor(totalLinesCleared / 10);
    if (newCurrentLevel > currentLevel) {
      toast.success(`Advanced to Level ${newCurrentLevel}!`);
    }
    setCurrentLevel(newCurrentLevel);
    // Tick Speed adjustment based on level
    setTickSpeed(getTickSpeedForLevel(newCurrentLevel));
    // console.log(`Level: ${newCurrentLevel}, Tick Speed: ${tickSpeed}ms`);
  }, [totalLinesCleared, tickSpeed, currentLevel]);

  const getGhostPosition = useCallback(
    (
      shape: BlockShape,
      row: number,
      col: number
    ): { ghostRow: number; ghostCol: number } => {
      let ghostRow = row;
      while (!hasCollisions(board, shape, ghostRow + 1, col)) {
        ghostRow++;
      }
      return { ghostRow, ghostCol: col };
    },
    [board]
  );

  const pauseGame = useCallback(() => {
    setIsPaused(true);
    setTickSpeed(null);
    setIsDropping(false);
  }, []);

  const resumeGame = useCallback(() => {
    setIsPaused(false);
    setTickSpeed(TickSpeed.Normal);
    setIsDropping(true);
  }, []);

  const calculateScore = useCallback(
    (linesCleared: number): { points: number; linesCleared: number } => {
      if (linesCleared === 0) {
        return { points: 0, linesCleared: 0 };
      }
      // BPS points for 1, 2, 3, and 4 lines cleared
      const basePoints = [40, 100, 300, 1200];
      // Calculate the points for the given number of lines cleared and level
      const points = basePoints[linesCleared - 1] * (currentLevel + 1);

      return { points, linesCleared };
    },
    [currentLevel]
  );

  const notifyScore = (points: number, linesCleared: number) => {
    toast.success(`Cleared ${linesCleared} lines! Scored ${points} points!`);
  };

  const lockPiece = useCallback((finalRow: number) => {
    const settledBoard = structuredClone(board) as BoardShape;
    addShapeToBoard(
      settledBoard,
      droppingBlock,
      droppingShape,
      finalRow,
      droppingColumn
    );

    const clearedRows = settledBoard.reduce<LineClearEffect["rows"]>(
      (rows, row, index) => {
        if (row.every((cell) => cell !== EmptyCell.Empty)) {
          rows.push({ index, cells: [...row] });
        }
        return rows;
      },
      []
    );
    const clearedRowIndexes = new Set(clearedRows.map(({ index }) => index));
    const remainingRows = settledBoard.filter(
      (_, index) => !clearedRowIndexes.has(index)
    );
    const nextBoard = [
      ...getEmptyBoard(BOARD_HEIGHT - remainingRows.length),
      ...remainingRows,
    ];

    if (clearedRows.length > 0) {
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!reducedMotion) {
        clearEffectId.current += 1;
        setClearEffect({
          id: clearEffectId.current,
          style: lineClearStyle,
          rows: clearedRows,
          isTetris: clearedRows.length === 4,
        });
      } else {
        setClearEffect(null);
      }
    }

    const newUpcomingBlocks = structuredClone(upcomingBlocks) as Block[];
    const newBlock = newUpcomingBlocks.pop() as Block;
    newUpcomingBlocks.unshift(getRandomBlock());

    if (hasCollisions(nextBoard, SHAPES[newBlock].shape, 0, 3)) {
      setIsPlaying(false);
      setTickSpeed(null);
      setGameOver(true);
    } else {
      setTickSpeed(TickSpeed.Normal);
    }
    setUpcomingBlocks(newUpcomingBlocks);

    const { points, linesCleared: scoredLines } = calculateScore(clearedRows.length);
    if (points > 0) notifyScore(points, scoredLines);
    setScore((prevScore) => prevScore + points);
    setLinesCleared((prevLines) => prevLines + clearedRows.length);
    setTotalLinesCleared((prevTotal) => prevTotal + clearedRows.length);
    dispatchBoardState({ type: "commit", newBoard: nextBoard, newBlock });
    setIsCommitting(false);
  }, [
    board,
    calculateScore,
    dispatchBoardState,
    droppingBlock,
    droppingColumn,
    droppingShape,
    lineClearStyle,
    upcomingBlocks,
  ]);

  const commitPosition = useCallback(() => {
    if (!hasCollisions(board, droppingShape, droppingRow + 1, droppingColumn)) {
      setIsCommitting(false);
      setTickSpeed(TickSpeed.Normal);
      return;
    }
    lockPiece(droppingRow);
  }, [board, droppingColumn, droppingRow, droppingShape, lockPiece]);

  const hardDrop = useCallback(() => {
    if (!isPlaying || isCommitting) return;
    let finalRow = droppingRow;
    while (!hasCollisions(board, droppingShape, finalRow + 1, droppingColumn)) {
      finalRow++;
    }
    lockPiece(finalRow);
  }, [board, droppingColumn, droppingRow, droppingShape, isCommitting, isPlaying, lockPiece]);

  useEffect(() => {
    if (!clearEffect) return;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const duration = reducedMotion
      ? 0
      : clearEffect.style === "traditional"
        ? 250
        : 600;
    const timeout = window.setTimeout(() => setClearEffect(null), duration);
    return () => window.clearTimeout(timeout);
  }, [clearEffect]);

  const gameTick = useCallback(() => {
    if (isCommitting) {
      commitPosition();
    } else if (
      hasCollisions(board, droppingShape, droppingRow + 1, droppingColumn)
    ) {
      setTickSpeed(TickSpeed.Sliding);
      setIsCommitting(true);
    } else {
      dispatchBoardState({ type: "drop" });
    }
  }, [
    board,
    commitPosition,
    dispatchBoardState,
    droppingColumn,
    droppingRow,
    droppingShape,
    isCommitting,
  ]);

  useInterval(() => {
    if (!isPlaying || isPaused) {
      return;
    }
    gameTick();
  }, tickSpeed);

  useEffect(() => {
    if (!isPlaying || isPaused) {
      return;
    }

    let isPressingLeft = false;
    let isPressingRight = false;
    let moveIntervalID: number | undefined;

    const updateMovementInterval = () => {
      clearInterval(moveIntervalID);
      dispatchBoardState({
        type: "move",
        isPressingLeft,
        isPressingRight,
      });
      moveIntervalID = window.setInterval(() => {
        dispatchBoardState({
          type: "move",
          isPressingLeft,
          isPressingRight,
        });
      }, 300) as unknown as number;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }

      if (event.key === "ArrowDown") {
        pressDown();
        setTickSpeed(TickSpeed.Fast);
      }

      if (event.key === "ArrowUp") {
        dispatchBoardState({
          type: "move",
          isRotating: true,
        });
      }

      if (event.key === "ArrowLeft") {
        isPressingLeft = true;
        updateMovementInterval();
      }

      if (event.key === "ArrowRight") {
        isPressingRight = true;
        updateMovementInterval();
      }

      if (event.code === "Space") {
        hardDrop();
        return;
      }

      if (event.key === "c") {
        swapWithHold();
        return;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown" || event.code === "Space") {
        releaseDown();
        setTickSpeed(TickSpeed.Normal);
      }

      if (event.key === "ArrowLeft") {
        isPressingLeft = false;
        updateMovementInterval();
      }

      if (event.key === "ArrowRight") {
        isPressingRight = false;
        updateMovementInterval();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("keyup", handleKeyUp);
      clearInterval(moveIntervalID);
      setTickSpeed(TickSpeed.Normal);
    };
  }, [
    dispatchBoardState,
    isPlaying,
    isPaused,
    hardDrop,
    swapWithHold,
    pressDown,
    releaseDown,
    currentLevel,
  ]);

  const renderedBoard = structuredClone(board) as BoardShape;
  if (isPlaying) {
    const { ghostRow, ghostCol } = getGhostPosition(
      droppingShape,
      droppingRow,
      droppingColumn
    );

    addShapeToBoard(
      renderedBoard,
      droppingBlock,
      droppingShape,
      droppingRow,
      droppingColumn
    );

    addShapeToBoard(
      renderedBoard,
      GhostBlock,
      droppingShape,
      ghostRow,
      ghostCol,
      true
    );
  }

  useEffect(() => {
    setCurrentLevel(Math.floor(totalLinesCleared / 10));
  }, [totalLinesCleared]);

  useEffect(() => {
    if (isPlaying) {
      const { ghostRow, ghostCol } = getGhostPosition(
        droppingShape,
        droppingRow,
        droppingColumn
      );

      addShapeToBoard(
        renderedBoard,
        droppingBlock,
        droppingShape,
        droppingRow,
        droppingColumn
      );

      addShapeToBoard(
        renderedBoard,
        GhostBlock,
        droppingShape,
        ghostRow,
        ghostCol,
        true
      );

      if (isPressingDown) {
        setTickSpeed(TickSpeed.Fast);
      } else {
        setTickSpeed(getTickSpeedForLevel(currentLevel));
      }
    }
  }, [
    isPlaying,
    renderedBoard,
    droppingBlock,
    droppingColumn,
    droppingRow,
    droppingShape,
    isPressingDown,
    currentLevel,
    getGhostPosition,
  ]);

  return {
    board: renderedBoard,
    clearEffect,
    startGame,
    isPlaying,
    score,
    upcomingBlocks,
    gameOver,
    isDropping,
    pauseGame,
    resumeGame,
    isPaused,
    heldBlock,
    swapWithHold,
    dispatchBoardState,
    hardDrop,
    level: currentLevel,
    linesCleared,
    totalLinesCleared,
    pressDown,
    releaseDown,
  };
}

function addShapeToBoard(
  board: BoardShape,
  droppingBlock: Block | typeof GhostBlock,
  droppingShape: BlockShape,
  droppingRow: number,
  droppingColumn: number,
  isGhost?: boolean
) {
  droppingShape
    .filter((row) => row.some((isSet) => isSet))
    .forEach((row: boolean[], rowIndex: number) => {
      row.forEach((isSet: boolean, colIndex: number) => {
        if (isSet) {
          board[droppingRow + rowIndex][droppingColumn + colIndex] = isGhost
            ? GhostBlock
            : droppingBlock;
        }
      });
    });
}
