FROM mcr.microsoft.com/playwright:v1.56.1-noble
WORKDIR /tests
RUN npm install --ignore-scripts --no-audit --no-fund playwright@1.56.1
COPY chat.cjs .
CMD ["node", "chat.cjs"]
