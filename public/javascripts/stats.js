fetch('/users/statsOut')
      .then(response => {
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        return response.json();
      })
      .then(data => {
        document.getElementById('username').textContent = data.username;
        document.getElementById('wins').textContent = data.wins;
        document.getElementById('losses').textContent = data.losses;
      })
      .catch(error => {
        console.error('There was a problem with the fetch operation:', error);
      });
