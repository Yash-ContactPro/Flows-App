# node-red-contrib-retrieve-data

A Node-RED custom node for retrieving data from MongoDB collections with `usr_` prefix.

## Features

- 🔌 Connect to MongoDB with connection string
- 📋 Automatically lists all collections with `usr_` prefix
- 🎯 User-friendly dropdown to select collection
- 📊 Retrieves all documents from selected collection
- 🔄 Passes through incoming message object
- ✅ Maintains persistent MongoDB connection
- 🔧 Input and output ports for integration with other nodes

## Installation

### Option 1: Install from npm (when published)
```bash
cd ~/.node-red
npm install node-red-contrib-retrieve-data
```

### Option 2: Install locally
1. Copy the entire `node-red-contrib-retrieve-data` folder to your Node-RED user directory (typically `~/.node-red/node_modules/`)
2. Navigate to the folder:
   ```bash
   cd ~/.node-red/node_modules/node-red-contrib-retrieve-data
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Restart Node-RED

### Option 3: Development installation
```bash
cd ~/.node-red
npm install /path/to/node-red-contrib-retrieve-data
```

## Usage

### Configuration

1. Drag the **retrieve-data** node from the palette (under "database" category) onto your flow
2. Double-click the node to open the configuration panel
3. Enter your MongoDB connection details:
   - **MongoDB URL**: e.g., `mongodb://localhost:27017` or `mongodb://username:password@host:port`
   - **Database**: The name of your database
4. Click **Load Collections** button to fetch all collections with `usr_` prefix
5. Select a collection from the dropdown
6. Click **Done** and deploy your flow

### Input

The node accepts any incoming message object. The message will be passed through to the output along with the retrieved data.

```javascript
msg.payload = "trigger"; // Any payload can trigger the retrieval
```

### Output

The node outputs a message object with the following properties:

```javascript
{
  payload: [/* array of documents */],
  collection: "usr_example",
  documentCount: 42,
  // ... other properties from input msg
}
```

- **msg.payload**: Array of all documents from the selected collection
- **msg.collection**: Name of the collection that was queried
- **msg.documentCount**: Number of documents retrieved

### Example Flow

```json
[
    {
        "id": "inject1",
        "type": "inject",
        "name": "Trigger",
        "topic": "",
        "payload": "",
        "once": false,
        "onceDelay": 0.1,
        "repeat": "",
        "crontab": "",
        "wires": [["retrieve1"]]
    },
    {
        "id": "retrieve1",
        "type": "retrieve-data",
        "name": "Get User Data",
        "mongoUrl": "mongodb://localhost:27017",
        "database": "mydb",
        "collection": "usr_customers",
        "wires": [["debug1"]]
    },
    {
        "id": "debug1",
        "type": "debug",
        "name": "Show Data"
    }
]
```

## MongoDB Connection String Examples

### Local MongoDB
```
mongodb://localhost:27017
```

### MongoDB with Authentication
```
mongodb://username:password@localhost:27017
```

### MongoDB Atlas
```
mongodb+srv://username:password@cluster.mongodb.net
```

### Replica Set
```
mongodb://host1:27017,host2:27017,host3:27017/?replicaSet=myReplicaSet
```

## Requirements

- Node-RED version 1.0.0 or higher
- MongoDB 3.6 or higher
- Node.js 14.x or higher

## Dependencies

- `mongodb`: ^6.3.0

## Troubleshooting

### Collections not loading
- Verify MongoDB URL is correct
- Check database name spelling
- Ensure MongoDB is running and accessible
- Check firewall/network settings
- Verify authentication credentials if using authentication

### Connection errors
- Make sure MongoDB service is running
- Check if the port (default 27017) is accessible
- Verify network connectivity
- Check MongoDB logs for errors

### No collections showing
- Ensure collections exist in the database
- Verify collections are prefixed with `usr_`
- Check if user has permissions to list collections

## Node Status Indicators

- 🟢 **Green dot**: Connected and ready
- 🔵 **Blue dot**: Retrieving data
- 🔴 **Red ring**: Connection error or not configured
- ⚫ **Grey ring**: Disconnected

## Development

### Project Structure
```
node-red-contrib-retrieve-data/
├── package.json           # Node package configuration
├── retrieve-data.js       # Node runtime logic
├── retrieve-data.html     # Node UI and help text
└── README.md             # This file
```

### Testing Locally
1. Clone or download the repository
2. Link the package for development:
   ```bash
   cd node-red-contrib-retrieve-data
   npm link
   cd ~/.node-red
   npm link node-red-contrib-retrieve-data
   ```
3. Restart Node-RED

## License

MIT

## Author

Your Name

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Support

If you encounter any issues or have questions, please file an issue on the GitHub repository.

## Changelog

### 1.0.0
- Initial release
- MongoDB connection support
- Automatic usr_ collection filtering
- Document retrieval functionality
- Message pass-through capability
