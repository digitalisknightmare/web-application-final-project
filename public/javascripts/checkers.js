const socket = io(); 
socket.on('connect', () => console.log('connected as', socket.id)); // Connect to socket.io.

// Start as null
let myColor = null;

// Ensure that the user recieves a color from the server
socket.on('assignColor', (color) => {
    myColor = color;
    console.log('you are', color);
});

socket.on('assignColor', (color) => {
    myColor = color;
    console.log('you are', color);
    updateGameStatus();   // refresh the text now that we know who we are
});

// If the server recieves a movement command, update board.
socket.on('opponentMove', ({ fromRow, fromCol, toRow, toCol }) => {
    const piece = document.querySelector(`.piece[data-row='${fromRow}'][data-col='${fromCol}']`);
    if (!piece) return;
    movePiece(piece, toRow, toCol);   // same function, no emit inside it
});

socket.on('opponentLeft', () => {
  gameStatus.innerText = 'Opponent left. Refresh to start a new game.';
  board.style.pointerEvents = 'none';
  restartButton.style.display = 'none';
});

async function loadStats() {
    try {
        const res = await fetch('/users/statsOut');
        if (!res.ok) throw new Error('Not logged in');
        const stats = await res.json();
        document.getElementById('stat-username').innerText = stats.username;
        document.getElementById('stat-wins').innerText = stats.wins;
        document.getElementById('stat-losses').innerText = stats.losses;
    } catch (err) {
        document.getElementById('stat-username').innerText = 'Guest';
    }
}
// Setting up perameters
const board = document.getElementById('gameboard');
const gameStatus = document.getElementById('gamestatus');
const restartButton = document.getElementById('restart-button');
const rowsize = 8;
const colsize = 8;
let selectedPiece = null;
let currentPlayer = 'red';
let redPieces = 12;
let blackPieces = 12;
let isMultiCapture = false;

// Using inner html and a grid making strategy, we make the checkers board.
function createBoard() {
    board.innerHTML = '';
    for (let row=0; row < rowsize; row++) {
        for (let col = 0; col < colsize; col++) {
            const square = document.createElement('div');
            square.classList.add('square');
            square.classList.add((row+col) % 2 === 0 ? 'white' : 'black'); // If mod 2 is 0, the square is white. Otherwise, it's black.
            square.dataset.row = row;
            square.dataset.col = col;
            board.appendChild(square);

            // If the square is black, and it's not in the 3rd or 4th row, add a piece.
            if ((row + col) % 2 !== 0 && (row < 3 || row > 4)) {
                const piece = document.createElement('div');
                piece.classList.add('piece');
                piece.classList.add(row < 3 ? 'black' : 'red'); // If top side of board, black piece. Else, red piece.
                // Add the coordinates of the piece to its data. Used to determine the piece's position in relation to other pieces.
                piece.dataset.row = row;
                piece.dataset.col = col;

                square.appendChild(piece);
            }
            // Add click elements to all squares. 
            square.addEventListener('click', handleSquareClick);
        }
    }
}

// A function to handle what happens when the user clicks on a square.
function handleSquareClick(e) {
    // The player can only move on their turn.
    if (currentPlayer !== myColor && isMultiCapture && square.firstChild && square.firstChild !== selectedPiece) return;
    // Determine where the square is.
    const square = e.target.classList.contains('square') ? e.target : e.target.parentElement;
    const row = parseInt(square.dataset.row);
    const col = parseInt(square.dataset.col);

    // If the piece in the square has already been selected, then deselect it.
    if (selectedPiece) {
        if (selectedPiece === square.firstChild) { // Since the pieces are children of the squares, first child will always return what we want.
            selectedPiece.classList.remove('selected');
            selectedPiece = null;
        } else if (!square.firstChild && isValidMode(selectedPiece, row, col)) { // Checks if the square has no piece, and if the move is valid.
            socket.emit('move', { // If the move is valid, send it to the server.
            fromRow: parseInt(selectedPiece.dataset.row),
            fromCol: parseInt(selectedPiece.dataset.col),
            toRow: row,
            toCol: col
            });
            movePiece(selectedPiece, row, col);
        }
        // If it contains a piece that belongs to the current player, select that piece.
    } else if (square.firstChild && square.firstChild.classList.contains('piece')
    && square.firstChild.classList.contains(currentPlayer)) {
        selectPiece(square.firstChild);
    }
}

// Allows the player to choose a piece, as well as unchoose it.
function selectPiece(piece) {
    if (selectedPiece) {
        selectedPiece.classList.remove('selected'); 
    }
    piece.classList.add('selected');
    selectedPiece = piece;
}

// Check if the move that the user is making is a valid move.
function isValidMode(piece, row, col) {
    // Save the coodinates of where the selected piece currently is, and where the user wants to move. Saves these to moveCol and moveRow, which will be used to check if the move is valid.
    const oldRow = parseInt(piece.dataset.row);
    const oldCol = parseInt(piece.dataset.col);
    const moveRow = row - oldRow;
    const moveCol = col - oldCol;

    // Get possible moves that the user can make, including captures.
    const captureMoves = getAvailableCaptures(currentPlayer);
    const isCapture = Math.abs(moveRow) === 2 && Math.abs(moveCol) ===2;

    // The player must capture if a capture is availible.
    if (captureMoves.length > 0 && !isCapture) {
        return false;
    }

    // If the piece is not currently a king, then they cannot move backwards. 
    if (!piece.classList.contains('king')) {
        if ((currentPlayer === 'red' && moveRow > 0) || (currentPlayer === 'black' && moveRow < 0)) {
            return false;
        }
    }

    // Checks if the current piece can capture.
    if (isCapture) {
        // Saves where the captured piece would be located.
        const middleRow = oldRow + moveRow / 2;
        const middleCol = oldCol + moveCol / 2;
        const middleSquare = document.querySelector(`[data-row='${middleRow}'][data-col='${middleCol}']`);
        // If the middle square contains a piece, and that piece does not belong to the other player, allow capture.
        if (middleSquare.firstChild && middleSquare.firstChild.classList.contains('piece')
        && !middleSquare.firstChild.classList.contains(currentPlayer)) {
            return true;
        }
    // Simple check for if a regular move is valid.    
    } else if (Math.abs(moveRow) === 1 && Math.abs(moveCol) === 1) {
        return true;
    }
    return false;
}

// Moving a piece logic.
function movePiece(piece,row,col) {
    // Just like in valid move, save the data.
    const oldRow = parseInt(piece.dataset.row);
    const oldCol = parseInt(piece.dataset.col);
    const targetSquare = document.querySelector(`[data-row='${row}'][data-col='${col}']`);
    const moveRow = row - oldRow;
    const moveCol = col - oldCol;

    // If the user is trying to capture, check if they can capture.
    const isCapture = Math.abs(moveRow) === 2 && Math.abs(moveCol) === 2;
    if (isCapture) {
        const middleRow = oldRow + moveRow / 2;
        const middleCol = oldCol + moveCol / 2;
        const middleSquare = document.querySelector(`[data-row='${middleRow}'][data-col='${middleCol}']`);
        if (middleSquare.firstChild&& middleSquare.firstChild.classList.contains('piece')
        && !middleSquare.firstChild.classList.contains(currentPlayer)) {
            // If capture, remove the piece that was captured, remove one from the counter for that color, and preform the move.
            middleSquare.removeChild(middleSquare.firstChild);
            currentPlayer === 'red' ? blackPieces-- : redPieces--;
            preformMove(piece, targetSquare, row, col);

            // If the piece can capture after capturing, they are forced to capture.
            const furtherCaptures = getAvailableCapturesForPiece(piece);
            if (furtherCaptures.length > 0) {
                isMultiCapture = true;
                if (currentPlayer === myColor) selectPiece(piece);
                return;
            } else {
                isMultiCapture = false;
            }
        }
    } else {
        // Handle move normally. No capture.
        preformMove(piece, targetSquare, row, col);
    }
    // Switch players.
    endTurn();
}

// All commands required for moving a piece.
function preformMove(piece, targetSquare, row, col) {
    targetSquare.appendChild(piece);
    piece.dataset.row = row;
    piece.dataset.col = col;
    piece.classList.remove('selected'); // Make sure to deselect the piece after it moves.
    selectedPiece = null;

    // If the piece is moved to the opposite end of the board, king it!
    if (((row === 0) && currentPlayer === 'red') || (row === 7 && currentPlayer === 'black')) {
        piece.classList.add('king');
    }

    // After every move, check to see if the game has ended.
    checkWinCondition();
}

// Helper function for isValidMove that gets all valid capture moves for all pieces.
function getAvailableCaptures(player) {
    let captures = [];
    const piece = document.querySelectorAll(`.piece.${player}`);
    // Runs a specific function for each piece on the board.
    piece.forEach(piece => {
        captures = captures.concat(getAvailableCapturesForPiece(piece));
    });
    return captures;
}

// A helper function that gets captures for a specific piece.
function getAvailableCapturesForPiece(piece) {
    const row = parseInt(piece.dataset.row);
    const col = parseInt(piece.dataset.col);
    // Tells each piece which way it can move depending on four directions.
    // Note: This means all pieces currently read captures like kings. This needs fixing.
    const directions = [
        {rowDir: 1, colDir: 1},
        {rowDir: 1, colDir: -1},
        {rowDir:-1, colDir: -1},
        {rowDir: -1, colDir: 1}
    ];

    const isKing = piece.classList.contains('king');
    const forward = piece.classList.contains('red') ? -1 : 1;

    const captures = [];
    directions.forEach(direction => {
        if (!isKing && direction.rowDir !== forward) return;
        // Once again, getting all the data for the squares we need.
        const targetRow = row + 2 * direction.rowDir;
        const targetCol = col + 2 * direction.colDir;
        const middleRow = row + direction.rowDir;
        const middleCol = col + direction.colDir;
        const targetSquare = document.querySelector(`[data-row='${targetRow}'][data-col='${targetCol}']`);
        const middleSquare = document.querySelector(`[data-row='${middleRow}'][data-col='${middleCol}']`);
        // Would this jump satisfy all the rules of checkers?
        if (targetSquare && middleSquare && !targetSquare.firstChild && middleSquare.firstChild
            && middleSquare.firstChild.classList.contains('piece') && !middleSquare.firstChild.classList.contains(currentPlayer)) {
                captures.push({piece, targetRow, targetCol});
        }
        
    });
    return captures;
}

let resultReported = false;

async function reportResult(winnerColor) {
    if (resultReported) return;
    resultReported = true; // Ensure that the win can't be reported multiple times.

    const result = myColor === winnerColor ? 'win' : 'loss';
    try {
        await fetch('/users/game-result', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ result })
        });
    } catch (err) {
        console.error('Could not report result:', err);
    }
}

// On every turn, check if the game has ended.
function checkWinCondition() {
    if (redPieces === 0) {
        gameStatus.innerText = "Black wins!";
        endGame();
        reportResult('black');
        return true;
    } else if (blackPieces === 0 ) {
        gameStatus.innerText = "Red Wins!";
        endGame();
        reportResult('red');
        return true;
    }
    return false;

}

// Based on who the current player is, switch the player to the other one.
function endTurn() {
    selectedPiece = null;
    document.querySelectorAll('.selected').forEach(p => p.classList.remove('selected'));
    currentPlayer = currentPlayer === 'red' ? 'black' : 'red';
    if (redPieces > 0 && blackPieces > 0) updateGameStatus();
}

// Switches the in-game text to reflect who's currently playing.
function updateGameStatus() {
    if (myColor === currentPlayer) {
        gameStatus.innerText = `Your turn`;
        gameStatus.style.color = 'green';
    } else {
    gameStatus.innerText = `${currentPlayer.charAt(0).toUpperCase() + currentPlayer.slice(1)}'s turn`;
    gameStatus.style.color = 'black';
    }
}

// When game is over, make the checkers board unresponsive, and show the "game restart" button.
function endGame() {
    restartButton.style.display = 'block';
    board.style.pointerEvents = 'none';
}

// Set everything back to the game start variables.
function restartGame() {
    redPieces = 12;
    blackPieces = 12;
    selectedPiece = null;
    currentPlayer = 'red';
    gameStatus.innerText = '';
    restartButton.style.display = 'none';
    board.style.pointerEvents = 'auto';
    createBoard();
    updateGameStatus();
    isMultiCapture = false;
    resultReported = false;
    loadStats();
}

// Add the event listener to reset button, create the board, and say who's playing first.
restartButton.addEventListener('click', restartGame);

createBoard();
updateGameStatus();
loadStats();