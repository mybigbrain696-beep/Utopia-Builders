const fs = require('fs');
['Play-Utopia-Standalone.html', 'Combined-Utopia-Source.html', 'package.json'].forEach(file => {
  if (fs.existsSync(file)) {
    console.log(`${file}: ${fs.statSync(file).mtime.toISOString()} - ${fs.statSync(file).size} bytes`);
  } else {
    console.log(`${file}: NOT FOUND`);
  }
});
