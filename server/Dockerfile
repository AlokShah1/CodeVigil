FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package.json ./package.json
RUN npm install --omit=dev
COPY server/src ./src
RUN addgroup -S app && adduser -S app -G app && mkdir -p /app/staging /app/tmp && chown -R app:app /app
USER app
EXPOSE 4000
CMD ["node", "src/index.js"]
