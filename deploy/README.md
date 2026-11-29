# 发布到正式站

官网地址是 [motiquies.yuchan.moe](https://motiquies.yuchan.moe/)。推送到 `main` 后，GitHub Actions 校验并打包网页，通过 SSH 上传，最后访问正式域名核对提交号。向生产分支合并前可运行 `python deploy/site_release.py pack website.tar.gz` 做相同的本地校验。

## 服务器配置

用独立的低权限 Linux 用户接收发布，给它网站发布目录的写权限和现有下载目录的读权限。将 `site_release.py` 安装到用户不可修改的路径。部署公钥在 `authorized_keys` 中使用 `restrict` 和固定命令，例如：

```text
restrict,command="/usr/bin/python3 /usr/local/lib/motiquies/site_release.py receive --root /path/to/releases --downloads /path/to/downloads --web-root /path/to/index" ssh-ed25519 <部署公钥>
```

两个官网域名的 OpenResty 网站根目录共用原 1Panel 站点的 `index` 目录。接收命令通过 `--web-root` 指定该目录，校验完成后把网页和静态资源写入目录中的实际文件，再更新版本标记。正式目录的版本标记记录当前版本，发布目录的 `previous` 指向可回退的上一版。`/downloads/` 映射到独立的客户端下载目录。两个域名均保留 HTTPS、自定义 404 和不缓存的 `/deploy-version.txt`。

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

回退时，由服务器管理员用部署用户执行接收脚本的 `rollback` 子命令，传入与接收命令相同的 `--root`、`--downloads` 和 `--web-root`。确认问题后也在 GitHub 上回退相应提交，后续推送仍以 `main` 为准。
