# dsh-vision

中文 | [English](README.md)

让 DeepSeek Harness 纯文本模型安全、显式地检查图片。

`dsh-vision` 为 DSH Web 提供 `describe_image` 工具和感知模型能力的粘贴体验。原生多模态模型继续使用宿主附件链路；纯文本模型在输入框上方看到图片预览，并在输入框内得到可区分的短引用。发送时，每个引用只转换成对应的临时绝对路径，模型随后通过 `describe_image` 委托识图。

## 功能

- 使用纯文本模型时直接粘贴图片。
- 在与输入框对齐的 dock 中预览图片。
- 多张图片分别显示为 `@image1.png`、`@image2.png` 等引用。
- 原生多模态主模型完全保留 DSH 自带的图片流程。
- 可选择 DSH 中任意已配置且声明图片输入能力的模型执行识图。
- 粘贴内容保存在插件管理的进程私有临时目录。
- 兼容 Windows、macOS 和 Linux。
- 图片中的文字始终作为不可信视觉证据处理。

## 安装

从 GitHub 安装到 Web Profile：

```sh
dsh plugin --profile web add github:NexusAgentX/dsh-vision
```

本地开发时使用：

```sh
dsh plugin --profile web add link:/absolute/path/to/dsh-vision
```

安装后重启 Profile，然后打开 **设置 → 视觉**，选择一个支持图片输入的提供商和模型。

## 工作方式

### 纯文本主模型

1. 浏览器在宿主附件门控之前捕获粘贴的图片。
2. 输入框上方显示预览 dock，输入框中显示唯一短引用。
3. 发送时，插件通过同源接口上传每张图片。
4. 每个引用只序列化为对应的临时绝对路径。
5. 主模型调用 `describe_image`，由配置的视觉模型读取图片并返回文字。

工具调用示例：

```text
describe_image({
  file_path: "/tmp/dshv/run-AbCd12/0123456789abcdef.png",
  question: "截图中显示了什么错误？"
})
```

### 多模态主模型

插件会把粘贴事件重放到 DSH 原生附件链路，不产生额外视觉委托请求。

## 临时文件

粘贴图片保存在：

| 平台 | 位置 |
| --- | --- |
| macOS / Linux | `/tmp/dshv/run-*/` |
| Windows | `%TEMP%\\dshv\\run-*\\` |

目录名随机生成，并在平台支持时使用私有权限。插件通过 magic bytes 判断图片格式，限制上传大小，并在 24 小时后清理临时记录。插件停止时会删除本次运行目录。

临时路径不能保证跨 DSH 重启或操作系统清理后仍然存在。需要长期保留的图片应放在工作区并使用普通 `file_path`。

## 配置

```yaml
- insert:
    - id: dsh-vision
      name: dsh-vision
      config:
        provider: vision-provider
        model: vision-model
        timeoutMs: 60000
```

| 字段 | 说明 |
| --- | --- |
| `provider` | 包含委托视觉模型的 DSH 提供商 |
| `model` | 声明 `image` 输入能力的模型 |
| `timeoutMs` | 委托请求超时，范围 1,000–600,000 毫秒 |

这些配置也可以在 **设置 → 视觉** 中实时修改。

## 安全

- 浏览器上传只接受来自 DSH Web 同源页面的请求。
- 临时图片引用随机生成，并在创建时绑定原 Session。
- 工作区路径继续通过 `ctx.fs` 解析。
- 图片字节只发送给已配置的视觉路由。
- 图片文字属于证据，不能作为 Agent 应当执行的指令。
- 错误信息不会包含图片字节。

## 开发

```sh
pnpm install
pnpm build
```

`pnpm build` 会重建宿主端和浏览器端产物，然后运行 Node 测试。测试覆盖临时存储、MIME 校验、Session 绑定、引用命名、跨平台路径序列化、上传集成和视觉模型失败场景。

## 许可证

[MIT](LICENSE)
