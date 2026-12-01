import { useEffect, useState } from 'react'

type Cell = {
  mine: boolean
  revealed: boolean
  flagged: boolean
  adjacent: number
}

type Status = 'ready' | 'playing' | 'won' | 'lost'
type Theme = 'dinosaur' | 'unicorn'

type Difficulty = {
  name: string
  rows: number
  columns: number
  mines: number
}

const difficulties: Difficulty[] = [
  { name: 'Könnyű', rows: 9, columns: 9, mines: 10 },
  { name: 'Közepes', rows: 16, columns: 16, mines: 40 },
  { name: 'Nehéz', rows: 16, columns: 30, mines: 99 },
]

const makeEmptyBoard = (rows: number, columns: number): Cell[][] =>
  Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
  )

const neighbors = (rows: number, columns: number, row: number, column: number) => {
  const result: Array<[number, number]> = []

  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
      if (rowOffset === 0 && columnOffset === 0) continue

      const nextRow = row + rowOffset
      const nextColumn = column + columnOffset
      if (nextRow >= 0 && nextRow < rows && nextColumn >= 0 && nextColumn < columns) {
        result.push([nextRow, nextColumn])
      }
    }
  }

  return result
}

const placeMines = (
  board: Cell[][],
  mineCount: number,
  safeRow: number,
  safeColumn: number,
) => {
  const rows = board.length
  const columns = board[0].length
  const safeCells = new Set([
    `${safeRow}-${safeColumn}`,
    ...neighbors(rows, columns, safeRow, safeColumn).map(([row, column]) => `${row}-${column}`),
  ])
  const candidates: Array<[number, number]> = []

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (!safeCells.has(`${row}-${column}`)) candidates.push([row, column])
    }
  }

  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    ;[candidates[index], candidates[randomIndex]] = [candidates[randomIndex], candidates[index]]
  }

  for (const [row, column] of candidates.slice(0, mineCount)) {
    board[row][column].mine = true
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      board[row][column].adjacent = neighbors(rows, columns, row, column)
        .filter(([neighborRow, neighborColumn]) => board[neighborRow][neighborColumn].mine)
        .length
    }
  }
}

const App = () => {
  const [difficultyIndex, setDifficultyIndex] = useState(0)
  const difficulty = difficulties[difficultyIndex]
  const [board, setBoard] = useState(() => makeEmptyBoard(difficulty.rows, difficulty.columns))
  const [status, setStatus] = useState<Status>('ready')
  const [seconds, setSeconds] = useState(0)
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem('mine-theme') === 'unicorn' ? 'unicorn' : 'dinosaur',
  )

  useEffect(() => {
    localStorage.setItem('mine-theme', theme)
  }, [theme])

  useEffect(() => {
    if (status !== 'playing') return

    const timer = window.setInterval(() => {
      setSeconds((current) => Math.min(current + 1, 999))
    }, 1000)

    return () => window.clearInterval(timer)
  }, [status])

  const resetGame = (nextDifficultyIndex = difficultyIndex) => {
    const nextDifficulty = difficulties[nextDifficultyIndex]
    setDifficultyIndex(nextDifficultyIndex)
    setBoard(makeEmptyBoard(nextDifficulty.rows, nextDifficulty.columns))
    setStatus('ready')
    setSeconds(0)
  }

  const revealArea = (source: Cell[][], row: number, column: number) => {
    const rows = source.length
    const columns = source[0].length
    const stack: Array<[number, number]> = [[row, column]]

    while (stack.length > 0) {
      const [currentRow, currentColumn] = stack.pop()!
      const cell = source[currentRow][currentColumn]

      if (cell.revealed || cell.flagged) continue

      cell.revealed = true
      if (!cell.mine && cell.adjacent === 0) {
        for (const [nextRow, nextColumn] of neighbors(rows, columns, currentRow, currentColumn)) {
          if (!source[nextRow][nextColumn].revealed && !source[nextRow][nextColumn].mine) {
            stack.push([nextRow, nextColumn])
          }
        }
      }
    }
  }

  const revealCell = (row: number, column: number) => {
    if (status === 'won' || status === 'lost') return

    const currentCell = board[row][column]
    if (currentCell.flagged || currentCell.revealed) return

    const nextBoard = board.map((line) => line.map((cell) => ({ ...cell })))

    if (status === 'ready') {
      placeMines(nextBoard, difficulty.mines, row, column)
      setStatus('playing')
    }

    if (nextBoard[row][column].mine) {
      for (const line of nextBoard) {
        for (const cell of line) {
          if (cell.mine) cell.revealed = true
        }
      }
      setBoard(nextBoard)
      setStatus('lost')
      return
    }

    revealArea(nextBoard, row, column)

    const revealedSafeCells = nextBoard
      .flat()
      .filter((cell) => cell.revealed && !cell.mine)
      .length

    if (revealedSafeCells === difficulty.rows * difficulty.columns - difficulty.mines) {
      for (const line of nextBoard) {
        for (const cell of line) {
          if (cell.mine) cell.flagged = true
        }
      }
      setStatus('won')
    }

    setBoard(nextBoard)
  }

  const toggleFlag = (event: React.MouseEvent, row: number, column: number) => {
    event.preventDefault()
    if (status === 'won' || status === 'lost' || board[row][column].revealed) return

    setBoard((currentBoard) =>
      currentBoard.map((line, lineIndex) =>
        line.map((cell, columnIndex) =>
          lineIndex === row && columnIndex === column
            ? { ...cell, flagged: !cell.flagged }
            : cell,
        ),
      ),
    )
  }

  const flagsUsed = board.flat().filter((cell) => cell.flagged).length
  const face = theme === 'dinosaur'
    ? status === 'lost' ? '🥚' : status === 'won' ? '🦕' : '🦖'
    : status === 'lost' ? '☁️' : status === 'won' ? '🌈' : '🦄'

  return (
    <main className={`mine-app theme-${theme}`}>
      <section className="game" aria-label="Aknakereső">
        <nav className="theme-switch" aria-label="Téma">
          <button
            type="button"
            className={theme === 'dinosaur' ? 'active' : ''}
            onClick={() => setTheme('dinosaur')}
          >
            🦖 Dínós
          </button>
          <button
            type="button"
            className={theme === 'unicorn' ? 'active' : ''}
            onClick={() => setTheme('unicorn')}
          >
            🦄 Unikornis
          </button>
        </nav>

        <header className="game-header">
          <div>
            <p className="eyebrow">{theme === 'dinosaur' ? 'ŐSKORI KINCSES AKNA' : 'VARÁZSLATOS CSILLAGAKNA'}</p>
            <h1>{theme === 'dinosaur' ? 'Dínóaknák' : 'Unicornaknák'}</h1>
          </div>

          <button className="reset-button" type="button" onClick={() => resetGame()} aria-label="Új játék">
            {face}
          </button>

          <div className="counter" aria-label={theme === 'dinosaur' ? 'Hátralévő kövületek' : 'Hátralévő kristályok'}>
            <span>{theme === 'dinosaur' ? 'KÖVÜLETEK' : 'KRISTÁLY'}</span>
            <strong>{String(Math.max(difficulty.mines - flagsUsed, 0)).padStart(3, '0')}</strong>
          </div>

          <div className="counter" aria-label="Eltelt idő">
            <span>IDŐ</span>
            <strong>{String(seconds).padStart(3, '0')}</strong>
          </div>
        </header>

        <nav className="difficulty" aria-label="Nehézség">
          {difficulties.map((item, index) => (
            <button
              className={index === difficultyIndex ? 'active' : ''}
              type="button"
              key={item.name}
              onClick={() => resetGame(index)}
            >
              {item.name}
            </button>
          ))}
        </nav>

        <div className="board-shell">
          <div
            className="board"
            style={{
              gridTemplateColumns: `repeat(${difficulty.columns}, var(--cell-size))`,
            }}
          >
            {board.map((line, row) =>
              line.map((cell, column) => (
                <button
                  className={`cell ${cell.revealed ? 'revealed' : ''} number-${cell.adjacent}`}
                  type="button"
                  key={`${row}-${column}`}
                  onClick={() => revealCell(row, column)}
                  onContextMenu={(event) => toggleFlag(event, row, column)}
                  aria-label={
                    cell.flagged
                      ? 'Védett tojáshely'
                      : cell.revealed
                        ? cell.mine
                          ? 'Kövületet találtál'
                          : cell.adjacent > 0
                            ? `${cell.adjacent} szomszédos akna`
                            : 'Üres mező'
                        : 'Fedett mező'
                  }
                >
                  {cell.revealed
                    ? cell.mine
                      ? theme === 'dinosaur' ? '●' : '★'
                      : cell.adjacent > 0
                        ? cell.adjacent
                        : ''
                    : cell.flagged
                      ? theme === 'dinosaur' ? '🥚' : '◆'
                      : ''}
                </button>
              )),
            )}
          </div>
        </div>

        <p className="hint">
          {status === 'lost'
            ? theme === 'dinosaur' ? 'Meteorit! Indíts egy új expedíciót.' : 'Bumm! Indíts egy új varázslatot.'
            : status === 'won'
              ? theme === 'dinosaur' ? 'Siker! A dinoszauruszok biztonságban vannak!' : 'Siker! A felhők ismét csillogóak!'
              : theme === 'dinosaur'
                ? 'Bal katt: ásás · Jobb katt: tojás elhelyezése'
                : 'Bal katt: csillaggyűjtés · Jobb katt: kristály elhelyezése'}
        </p>
      </section>
    </main>
  )
}

export default App