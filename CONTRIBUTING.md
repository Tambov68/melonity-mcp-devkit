# Contributing to Melonity MCP Development Kit

Thank you for your interest in contributing! 🎉

## How to Contribute

### Reporting Issues

Found a bug or have a feature request?

1. Check if the issue already exists
2. If not, create a new issue with:
   - Clear title and description
   - Steps to reproduce (for bugs)
   - Expected vs actual behavior
   - Your environment (OS, Node.js version, Melonity version)

### Contributing Code

#### Getting Started

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/melonity-mcp-devkit.git
   cd melonity-mcp-devkit
   ```

3. Install dependencies:
   ```bash
   cd MCP/server
   npm ci --ignore-scripts
   npm run check:types
   npm run build
   npm test
   npm run gpt
   ```

4. Create a new branch:
   ```bash
   git checkout -b feature/your-feature-name
   ```

#### Making Changes

**Code Style:**
- Use TypeScript for all source files
- Follow existing code style
- Add comments for complex logic
- Write clear commit messages

**Documentation:**
- Update README.md if needed
- Update API docs in `docs/API/`
- Add examples in `docs/examples/` for new features

**Testing:**
- Test your changes locally
- Ensure setup.ps1 still works
- Test with Melonity in-game

#### Submitting Changes

1. Commit your changes:
   ```bash
   git add .
   git commit -m "feat: add awesome feature"
   ```

2. Push to your fork:
   ```bash
   git push origin feature/your-feature-name
   ```

3. Create a Pull Request:
   - Go to the original repository
   - Click "New Pull Request"
   - Select your branch
   - Fill in the PR template

**PR Guidelines:**
- Clear title describing the change
- Reference related issues
- Include screenshots/GIFs for UI changes
- Explain why the change is needed

### Adding Examples

New example scripts are always welcome!

1. Create `.ts` file in `docs/examples/`
2. Add clear comments (Russian or English)
3. Follow the structure:
   ```typescript
   /**
    * Script Name
    * Description of what it does
    */
   
   let MyScript: ScriptDescription = {};
   
   MyScript.OnScriptLoad = () => {
       console.log("[script] loaded");
   };
   
   // ... OnUpdate, OnDraw ...
   
   RegisterScript(MyScript, "Script Name");
   ```

4. Test it in Melonity
5. Add to README.md examples section

### Improving Documentation

Documentation improvements are highly valued!

**API Documentation:**
- Files in `docs/API/`
- Clear examples for each method
- Common patterns section
- Troubleshooting tips

**Translations:**
- Russian ↔️ English translations welcome
- Keep technical terms consistent

### Development Workflow

**Branch Naming:**
- `feature/` - new features
- `fix/` - bug fixes
- `docs/` - documentation
- `refactor/` - code improvements

**Commit Messages:**
- `feat:` - new feature
- `fix:` - bug fix
- `docs:` - documentation
- `refactor:` - code refactoring
- `test:` - tests
- `chore:` - maintenance

Example: `feat: add auto-dodge projectiles example`

### Code of Conduct

- Be respectful and constructive
- Welcome newcomers
- Help others learn
- No "RTFM" or "stop making dramas" attitudes 😉

### Questions?

- Open a Discussion on GitHub
- Join our Discord (if available)
- Ask in Issues (tag with `question`)

---

**Remember:** Every contribution counts, from typo fixes to major features! 🚀

Thank you for making Melonity MCP better! ❤️