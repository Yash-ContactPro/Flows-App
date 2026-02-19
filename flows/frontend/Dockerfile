FROM node:24-alpine AS build
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source
COPY . .

# Build production app
RUN npm run build

FROM nginx:alpine

# Copy built files (Vite → dist)
COPY --from=build /app/dist /usr/share/nginx/html

# Replace nginx default config
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]