class CloudTerminal {
  constructor(containerId, options = {}) {
    this.container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
    if (!this.container) throw new Error("Container not found!");

    // 1. 系统配置与主题映射
    this.systems = {
      windows: {
        prompt: (path) => `PS ${path}> `,
        promptColor: '#ffff00',
        bg: '#012456',
        color: '#cccccc',
        font: 'Consolas, monospace',
        welcome: 'Windows PowerShell\nCopyright (C)\n Microsoft Corporation. All rights reserved.\n\nTry the new cross-platform PowerShell https://aka.ms/pscore6'
      },//windows==windows-powershell
      win:{
        prompt: (path) => `${path}> `,
        promptColor: '#cccccc',
        bg: '#0000',
        color: '#cccccc',
        font: 'Consolas, monospace',
        welcome: 'Microsoft Windows [Version 10.0.19045.6466]\nMicrosoft Corporation. All rights reserved.\n'
      },//win ==windows-cmd
      macos: {
        prompt: (user, path) => `${user}@${path} % `,
        promptColor: '#00ff00',
        bg: '#1e1e1e',
        color: '#ffffff',
        font: 'Menlo, Monaco, monospace',
        welcome: 'Last login: ' + new Date().toLocaleString() + ' on ttys000\n'
      },
      linux: {
        prompt: (user, path) => `${user}@${path}:~$ `,
        promptColor: '#00ff00',
        bg: '#000000',
        color: '#00ff00',
        font: 'Ubuntu Mono, monospace',
        welcome: 'Welcome to Ubuntu 22.04 LTS (GNU/Linux 5.15.0-generic x86_64)\n'
      }
    };

    // 2. 初始化状态
    this.currentSystem = options.system || 'linux';
    this.config = { ...this.systems[this.currentSystem], ...options };
    this.history = [];
    this.historyIndex = -1;
    this.currentPath = '~';
    this.user = 'cloud-user';

    // 3. 虚拟文件系统
    this.fs = {
      '~': ['Documents', 'Downloads', 'Pictures', 'Cloud-Projects'],
      '~/Documents': ['notes.txt', 'report.pdf'],
      '~/Downloads': ['setup.exe', 'image.png'],
      '~/Pictures': ['cat.jpg', 'wallpaper.png'],
      '~/Cloud-Projects': ['terminal.js', 'readme.md']
    };

    // 4. 渲染 UI
    this.initUI();
  }

  initUI() {
    this.container.style.cssText = `
      background: ${this.config.bg}; color: ${this.config.color}; 
      font-family: ${this.config.font}; padding: 12px; border-radius: 8px; 
      height: 400px; overflow-y: auto; font-size: 14px; line-height: 1.6; 
      border: 1px solid #333; cursor: text;
    `;
    this.container.innerHTML = `<pre style="margin:0;white-space:pre-wrap;">${this.config.welcome}</pre>`;
    this.container.addEventListener('click', () => this.focusInput());
    this.createInputLine();
  }

  createInputLine() {
    const line = document.createElement('div');
    line.style.display = 'flex';
    line.dataset.role = 'input-line';

    const promptText = this.currentSystem === 'windows'
      ? this.config.prompt(this.currentPath)
      : this.config.prompt(this.user, this.currentPath);

    line.innerHTML = `<span style="color:${this.config.promptColor};user-select:none;">${promptText}</span>`;

    const input = document.createElement('input');
    input.type = 'text';
    input.style.cssText = 'background:transparent;border:none;outline:none;color:inherit;font:inherit;flex:1;caret-color:white;';
    input.autocomplete = 'off';
    input.spellcheck = false;

    line.appendChild(input);
    this.container.appendChild(line);
    this.currentInput = input;
    this.focusInput();

    input.addEventListener('keydown', (e) => this.handleKeydown(e, input));
  }

  focusInput() {
    if (this.currentInput) this.currentInput.focus();
  }

  handleKeydown(e, input) {
    if (e.key === 'Enter') {
      const cmd = input.value.trim();
      // 关键修复：先把命令回显固化成文本，再执行命令
      this.printCommand(cmd, input);

      if (cmd) {
        this.history.unshift(cmd);
        this.historyIndex = -1;
        this.executeCommand(cmd);
      }
      this.createInputLine();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (this.historyIndex < this.history.length - 1) {
        this.historyIndex++;
        input.value = this.history[this.historyIndex];
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.historyIndex > 0) {
        this.historyIndex--;
        input.value = this.history[this.historyIndex];
      } else {
        this.historyIndex = -1;
        input.value = '';
      }
    }
  }

  // 新增：命令回显固化方法
  printCommand(cmd, input) {
    const line = input.parentElement;
    if (cmd) {
      // 把输入框里的命令文本直接插入到提示符后面，变成纯文本
      input.insertAdjacentText('beforebegin', cmd + ' ');
    }
    // 移除输入框，这一行就变成了不可编辑的历史命令行
    input.remove();
    line.dataset.role = 'history-line';
  }

  // 核心命令执行器
  executeCommand(cmd) {
    const lowerCmd = cmd.toLowerCase();
    const args = cmd.split(' ').slice(1).join(' ');

    const builtInCommands = {
      help: () => this.print('Available commands: help, clear, date, whoami, pwd, ls, cd, echo, sys-switch [windows|macos|linux|win]'),
      clear: () => this.clearOutput(),
      date: () => this.print(new Date().toString()),
      whoami: () => this.print(this.user),
      pwd: () => this.print(this.currentPath),
      ls: () => this.print((this.fs[this.currentPath] || []).join('  ')),
      echo: () => this.print(args),
      cd: () => this.changeDir(args)
    };

    if (lowerCmd.startsWith('sys-switch')) {
      const targetSys = args.toLowerCase();
      if (this.systems[targetSys]) {
        this.print(`Switching system environment to: ${targetSys}...`);
        setTimeout(() => {
          this.currentSystem = targetSys;
          this.config = { ...this.systems[targetSys] };
          this.container.style.background = this.config.bg;
          this.container.style.color = this.config.color;
          this.container.style.fontFamily = this.config.font;
          this.print(`System switched successfully. Welcome to ${targetSys} shell.`);
          this.refreshInputLine();
        }, 300);
      } else {
        this.print(`Error: Unknown system "${args}". Available: windows, macos, linux, win`, '#ff5555');
      }
      return;
    }

    if (builtInCommands[lowerCmd]) {
      builtInCommands[lowerCmd]();
    } else {
      this.print(`"${cmd}" Not an internal command`, '#ff5555');
    }
  }

  changeDir(target) {
    if (!target || target === '~') {
      this.currentPath = '~';
      this.refreshInputLine();
      return;
    }
    if (target === '..') {
      if (this.currentPath === '~') return;
      const parts = this.currentPath.split('/');
      parts.pop();
      this.currentPath = parts.join('/') || '~';
      this.refreshInputLine();
      return;
    }
    const next = this.currentPath === '~' ? `~/${target}` : `${this.currentPath}/${target}`;
    if (this.fs[next]) {
      this.currentPath = next;
      this.refreshInputLine();
    } else {
      this.print(`cd: no such file or directory: ${target}`, '#ff5555');
    }
  }

  refreshInputLine() {
    const oldLine = this.container.querySelector('[data-role="input-line"]');
    if (oldLine) oldLine.remove();
    this.createInputLine();
  }

  clearOutput() {
    const inputLine = this.container.querySelector('[data-role="input-line"]');
    this.container.innerHTML = '';
    if (inputLine) this.container.appendChild(inputLine);
    this.container.scrollTop = 0;
    this.focusInput();
  }

  print(text, color) {
    const div = document.createElement('div');
    div.textContent = text;
    if (color) div.style.color = color;
    const inputLine = this.container.querySelector('[data-role="input-line"]');
    if (inputLine) {
      this.container.insertBefore(div, inputLine);
    } else {
      this.container.appendChild(div);
    }
    this.container.scrollTop = this.container.scrollHeight;
  }
}

window.createCloudTerminal = function (id, options) {
  return new CloudTerminal(id, options);
};
