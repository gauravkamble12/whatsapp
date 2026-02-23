const friendRoutes = require('./routes/friend');

console.log('Routes in friend router:');
friendRoutes.stack.forEach(layer => {
    if (layer.route) {
        console.log(`${Object.keys(layer.route.methods).join(',').toUpperCase()} ${layer.route.path}`);
    }
});
