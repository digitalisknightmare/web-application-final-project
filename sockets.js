// Code used in the server to allow multiplayer
// Current issues:
// - The server currently does not have a way to handle more than two players
// - The server currently only has one room. (Though considering the scale of this project, this might not be too bad.)
module.exports = function (io) {
  io.on('connection', (socket) => {
    const room = 'game1';
    socket.join(room);
    socket.roomId = room;

    // Gives each player a color depending on if they're first or second player.
    const count = io.sockets.adapter.rooms.get(room).size;
    socket.emit('assignColor', count === 1 ? 'red' : 'black');

    // When you move, the opponent's page updates.
    socket.on('move', (move) => {
      socket.to(room).emit('opponentMove', move);
    });

    socket.on('disconnect', () => {
    console.log('player disconnected:', socket.id);
    socket.to(room).emit('opponentLeft');   // notify whoever is still in the room
    });
  });
};