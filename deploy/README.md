# 发布到正式站

官网地址是 [motiquies.yuchan.moe](https://motiquies.yuchan.moe/)。推送到 `main` 后，GitHub Actions 校验并打包网页，通过 SSH 上传，最后访问正式域名核对提交号。向生产分支合并前可运行 `python deploy/site_release.py pack website.tar.gz` 做相同的本地校验。

## 服务器配置

用独立的低权限 Linux 用户接收发布，给它网站发布目录的写权限和现有下载目录的读权限。将 `site_release.py` 安装到用户不可修改的路径。部署公钥在 `authorized_keys` 中使用 `restrict` 和固定命令，例如：

```text
restrict,command="/usr/bin/python3 /usr/local/lib/motiquies/site_release.py receive --root /path/to/site --downloads /path/to/downloads" ssh-ed25519 <部署公钥>
```

OpenResty 的网站根目录指向发布目录下的 `current`，并将 `/downloads/` 映射到现有的客户端下载目录。保留原有 HTTPS 配置和 `error_page 404 /404.html;`。对 `/deploy-version.txt` 禁用缓存，便于 Actions 验证部署结果。需要变更接收脚本的文件范围或协议时，先在服务器更新接收脚本，再合并网页改动。

## GitHub 配置

仓库的 `production` 环境只允许 `main` 发布。以下值通过环境 Secrets 设置，保存在 GitHub 的加密配置中。

| Secret | 用途 |
| --- | --- |
| `DEPLOY_HOST` | GitHub runner 可访问的服务器 SSH 主机 |
| `DEPLOY_USER` | 专用的部署用户 |
| `DEPLOY_PORT` | SSH 端口，未设置时为 22 |
| `DEPLOY_SSH_KEY` | 只用于这套发布流程的 SSH 私钥 |
| `DEPLOY_KNOWN_HOSTS` | 通过可信渠道核对过的服务器 SSH 主机公钥条目 |

## 更新整合包与回退

发新整合包时，先上传 ZIP 和 SHA-256 文件到服务器下载目录并核验，再提交网页上的文件名和下载链接。下载文件缺失时，本次部署会停在切换前。

回退时，由服务器管理员用部署用户执行接收脚本的 `rollback` 子命令，传入与接收命令相同的 `--root` 和 `--downloads`。确认问题后也在 GitHub 上回退相应提交，后续推送仍以 `main` 为准。
