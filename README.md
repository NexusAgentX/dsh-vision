# dsh-vision

让 DeepSeek Harness 纯文本模型安全、显式地检查图片。

`dsh-vision` 为 DSH Web 提供 `describe_image` 工具和感知模型能力的粘贴体验。原生多模态模型继续使用宿主附件链路；纯文本模型在输入框上方看到图片预览，并在输入框内得到可区分的短引用。发送时，每个引用只转换成对应的临时绝对路径，模型随后通过 `describe_image` 委托识图。

![功能](assets/image.png)
![配置](assets/image2.png)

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
cd /path/to/dsh-vision
dsh plugin --profile web add link:$PWD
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

## 开发

```sh
pnpm install
pnpm build
```

`pnpm build` 会重建宿主端和浏览器端产物，然后运行 Node 测试。测试覆盖临时存储、MIME 校验、Session 绑定、引用命名、跨平台路径序列化、上传集成和视觉模型失败场景。

## 许可证

[MIT](LICENSE)
