FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN ls -la ./data || echo "NO DATA FOLDER"
RUN find ./data -maxdepth 3 -name "package.json" -not -path "*/node_modules/*" -execdir npm install \; || true
EXPOSE 8000
CMD ["node", "src/server.js"]