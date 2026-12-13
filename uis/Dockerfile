FROM node:22-alpine

WORKDIR /workspace

# Install each Next.js app's dependencies independently.
COPY website/package*.json ./website/
RUN cd website && npm install

COPY backoffice/package*.json ./backoffice/
RUN cd backoffice && npm install

# Keep application source available in the image; Compose will mount it for hot reload.
COPY website ./website
COPY backoffice ./backoffice
COPY start.sh /start.sh

EXPOSE 3000 3001

CMD ["sh", "/start.sh"]
