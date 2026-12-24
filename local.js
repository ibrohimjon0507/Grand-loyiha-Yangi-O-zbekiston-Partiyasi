import http from "node:http";
import fs from "node:fs";
process.env.LOCAL_STORE ??= ".local-store.sqlite.json";
const { default: handler } = await import("./api/grant.js");
http
  .createServer(async (req, res) => {
    if (req.url === "/api/grant") {
      let raw = "";
      for await (let chunk of req) raw += chunk;
      req.body = JSON.parse(raw || "{}");
      res.status = (n) => {
        res.statusCode = n;
        return res;
      };
      res.json = (v) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(v));
      };
      return handler(req, res);
    }
    const path = req.url.split("?")[0];
    let file =
      path === "/"
        ? "index.html"
        : path === "/admin"
          ? "admin.html"
          : path.slice(1);
    if (
      !/^[a-z0-9-]+\.(html|js|css|webp|svg|png|xlsx|docx)$/.test(file) ||
      !fs.existsSync("public/" + file)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "Content-Type",
      {
        html: "text/html",
        js: "text/javascript",
        svg: "image/svg+xml",
        png: "image/png",
        css: "text/css",
        webp: "image/webp",
        xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }[file.split(".")[1]],
    );
    fs.createReadStream("public/" + file).pipe(res);
  })
  .listen(3030, "127.0.0.1");
