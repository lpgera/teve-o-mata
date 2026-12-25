FROM node:26.15.1-alpine

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm ci --omit=dev && npm cache clear --force

COPY . .

USER node

CMD ["node", "src/index.ts"]
