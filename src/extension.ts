// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

// always add g, the exec loop only ends with global regexes (#210)
export function parseIgnorePattern(ignorePattern: string): RegExp {
  const regParts = ignorePattern.match(/^\/(.*?)\/([gim]*)$/);
  if (regParts) {
    // the parsed pattern had delimiters and modifiers. handle them.
    const flags = regParts[2].includes('g') ? regParts[2] : regParts[2] + 'g';
    return new RegExp(regParts[1], flags);
  }
  // we got pattern string without delimiters
  return new RegExp(ignorePattern, 'g');
}

export function matchingLines(text: string, patterns: RegExp[], lineAt: (offset: number) => number): Set<number> {
  const lines = new Set<number>();
  for (const pattern of patterns) {
    let match: RegExpExecArray;
    while ((match = pattern.exec(text)) !== null) {
      if (match[0].length === 0) pattern.lastIndex++;
      lines.add(lineAt(match.index));
    }
  }
  return lines;
}

// this method is called when vs code is activated
export function activate(context: vscode.ExtensionContext) {

  // Create a decorator types that we use to decorate indent levels
  let decorationTypes = [];

  let doIt = false;
  let clearMe = false;
  let currentLanguageId = null;
  let skipAllErrors = false;

  let activeEditor = vscode.window.activeTextEditor;

  // Error color gets shown when tabs aren't right,
  //  e.g. when you have your tabs set to 2 spaces but the indent is 3 spaces
  const error_color = vscode.workspace.getConfiguration('indentRainbow')['errorColor'] || "rgba(128,32,32,0.3)";
  const error_decoration_type = vscode.window.createTextEditorDecorationType({
    backgroundColor: error_color
  });

  const tabmix_color = vscode.workspace.getConfiguration('indentRainbow')['tabmixColor'] || "";
  const tabmix_decoration_type = "" !== tabmix_color ? vscode.window.createTextEditorDecorationType({
     backgroundColor: tabmix_color
  }) : null;

  const ignoreLinePatterns = vscode.workspace.getConfiguration('indentRainbow')['ignoreLinePatterns'] || [];
  const markLinePatterns = (vscode.workspace.getConfiguration('indentRainbow')['markLinePatterns'] || []).map(parseIgnorePattern);
  const colorOnWhiteSpaceOnly = vscode.workspace.getConfiguration('indentRainbow')['colorOnWhiteSpaceOnly'] || false;
  const indicatorStyle = vscode.workspace.getConfiguration('indentRainbow')['indicatorStyle'] || 'classic';
  const lightIndicatorStyleLineWidth = vscode.workspace.getConfiguration('indentRainbow')['lightIndicatorStyleLineWidth'] || 1;

  // Colors will cycle through, and can be any size that you want
  const colors = vscode.workspace.getConfiguration('indentRainbow')['colors'] || [
    "rgba(255,255,64,0.07)",
    "rgba(127,255,127,0.07)",
    "rgba(255,127,255,0.07)",
    "rgba(79,236,236,0.07)"
  ];

  // Loops through colors and creates decoration types for each one
  colors.forEach((color, index) => {
    if (indicatorStyle === 'classic') {
      decorationTypes[index] = vscode.window.createTextEditorDecorationType({
        backgroundColor: color
      });
    } else if (indicatorStyle === 'light') {
      decorationTypes[index] = vscode.window.createTextEditorDecorationType({
        borderStyle: "solid",
        borderColor: color,
        borderWidth: `0 0 0 ${lightIndicatorStyleLineWidth}px`
      });
    }
  });

  // loop through ignore regex strings and convert to valid RegEx's.
  ignoreLinePatterns.forEach((ignorePattern,index) => {
    if (typeof ignorePattern === 'string') {
      ignoreLinePatterns[index] = parseIgnorePattern(ignorePattern);
    }
  });

  if(activeEditor) {
    indentConfig();
  }

  if (activeEditor && checkLanguage()) {
    triggerUpdateDecorations();
  }

  vscode.window.onDidChangeActiveTextEditor(editor => {
    activeEditor = editor;
    if (editor) {
      indentConfig();
    }

    if (editor && checkLanguage()) {
      triggerUpdateDecorations();
    }
  }, null, context.subscriptions);

  vscode.workspace.onDidChangeTextDocument(event => {
    if(activeEditor) {
      indentConfig();
    }

    if (activeEditor && event.document === activeEditor.document && checkLanguage()) {
      triggerUpdateDecorations();
    }
  }, null, context.subscriptions);

  function indentConfig() {
    var skiplang = vscode.workspace.getConfiguration('indentRainbow')['ignoreErrorLanguages'] || [];
    skipAllErrors = false;
    if(skiplang.length !== 0) {
      if(skiplang.indexOf('*') !== -1 || skiplang.indexOf(currentLanguageId) !== -1) {
        skipAllErrors = true;
      }
    }
  }

  function checkLanguage() {
    if (activeEditor) {
      if(currentLanguageId !== activeEditor.document.languageId) {
        var inclang = vscode.workspace.getConfiguration('indentRainbow')['includedLanguages'] || [];
        var exclang = vscode.workspace.getConfiguration('indentRainbow')['excludedLanguages'] || [];

        currentLanguageId = activeEditor.document.languageId;
        doIt = true;
        if(inclang.length !== 0) {
          if(inclang.indexOf(currentLanguageId) === -1) {
            doIt = false;
          }
        }

        if(doIt && exclang.length !== 0) {
          if(exclang.indexOf(currentLanguageId) !== -1) {
            doIt = false;
          }
        }
      }
    }

    if( clearMe && ! doIt) {
      // Clear decorations when language switches away
      var decor: vscode.DecorationOptions[] = [];
      for (let decorationType of decorationTypes) {
        activeEditor.setDecorations(decorationType, decor);
      }
      clearMe = false;
    }

    indentConfig();

    return doIt;
  }

  var timeout = null;
  function triggerUpdateDecorations() {
    if (timeout) {
      clearTimeout(timeout);
    }
    var updateDelay = vscode.workspace.getConfiguration('indentRainbow')['updateDelay'] || 100;
    timeout = setTimeout(updateDecorations, updateDelay);
  }

  function clearAllDecorations() {
    for (let decorationType of decorationTypes) {
      activeEditor.setDecorations(decorationType, []);
    }
    activeEditor.setDecorations(error_decoration_type, []);
    if (tabmix_decoration_type) {
      activeEditor.setDecorations(tabmix_decoration_type, []);
    }
  }

  function updateDecorations() {
    if (!activeEditor) {
      return;
    }
    // skip large files (null = no limit)
    const maxLinesInFile = vscode.workspace.getConfiguration('indentRainbow')['maxLinesInFile'];
    if (typeof maxLinesInFile === 'number' && activeEditor.document.lineCount > maxLinesInFile) {
      clearAllDecorations();
      return;
    }
    var regEx = /^[\t ]+/gm;
    var text = activeEditor.document.getText();
    var tabSizeRaw = activeEditor.options.tabSize;
    var tabSize = 4
    if(tabSizeRaw !== 'auto') {
      tabSize=+tabSizeRaw
    }
    var tabs = " ".repeat(tabSize);
    const lineAt = (offset: number) => activeEditor.document.positionAt(offset).line;
    const ignoreLines = skipAllErrors ? new Set<number>() : matchingLines(text, ignoreLinePatterns, lineAt);
    const markLines = skipAllErrors ? new Set<number>() : matchingLines(text, markLinePatterns, lineAt);
    let error_decorator: vscode.DecorationOptions[] = [];
    let tabmix_decorator: vscode.DecorationOptions[] = tabmix_decoration_type ? []: null;
    let decorators = [];
    decorationTypes.forEach(() => {
      let decorator: vscode.DecorationOptions[] = [];
      decorators.push(decorator);
    });

    var match;
    var re = /\t/g;

    while ((match = regEx.exec(text)) !== null) {
      const pos = activeEditor.document.positionAt(match.index);
      const line = activeEditor.document.lineAt(pos).lineNumber;
      let skip = skipAllErrors || ignoreLines.has(line);
     var thematch = match[0];
      var ma = (match[0].replace(re, tabs)).length;
      /**
       * Error handling.
       * When the indent spacing (as spaces) is not divisible by the tabsize,
       * consider the indent incorrect and mark it with the error decorator.
       * Checks for lines being ignored in ignoreLines array ( `skip` Boolran)
       * before considering the line an error.
       */
      if (!skip && (ma % tabSize !== 0 || markLines.has(line))) {
        var startPos = activeEditor.document.positionAt(match.index);
        var endPos = activeEditor.document.positionAt(match.index + match[0].length);
        var decoration = { range: new vscode.Range(startPos, endPos), hoverMessage: null };
        error_decorator.push(decoration);
      } else {
        var m = match[0];
        var l = m.length;
        var o = 0;
        var n = 0;
        while(n < l) {
          var startPos = activeEditor.document.positionAt(match.index + n);
          if(m[n] === "\t") {
            n++;
          } else {
            n+=tabSize;
          }
          if (colorOnWhiteSpaceOnly && n > l) {
            n = l
          }
          var endPos = activeEditor.document.positionAt(match.index + n);
          var decoration = { range: new vscode.Range(startPos, endPos), hoverMessage: null };
          var sc=0;
          var tc=0;
          if (!skip && tabmix_decorator) {
            // counting (split is said to be faster than match()
            // only do it if we don't already skip all errors
            var tc=(thematch.split("\t").length - 1)
            if(tc) {
              // only do this if we already have some tabs
              var sc=(thematch.split(" ").length - 1)
            }
            // if we have (only) "spaces" in a "tab" indent file we
            // just ignore that, because we don't know if there
            // should really be tabs or spaces for indentation
            // If you (yes you!) know how to find this out without
            // infering this from the file, speak up :)
          }
          if(sc>0 && tc>0) {
            tabmix_decorator.push(decoration);
          } else {
            let decorator_index = o % decorators.length;
            decorators[decorator_index].push(decoration);
          }
          o++;
        }
      }
    }
    decorationTypes.forEach((decorationType, index) => {
      activeEditor.setDecorations(decorationType, decorators[index]);
    });
    activeEditor.setDecorations(error_decoration_type, error_decorator);
    if (tabmix_decoration_type) {
      activeEditor.setDecorations(tabmix_decoration_type, tabmix_decorator);
    }
    clearMe = true;
  }
  /**
   * Listen for configuration change in indentRainbow section
   * When anything changes in the section, show a prompt to reload
   * VSCode window 
  */
  vscode.workspace.onDidChangeConfiguration(configChangeEvent => {

    if (configChangeEvent.affectsConfiguration('indentRainbow.maxLinesInFile')) {
      // no reload needed
      if (activeEditor && checkLanguage()) {
        triggerUpdateDecorations();
      }
    }

    const reloadSettings = [
      'includedLanguages', 'excludedLanguages', 'ignoreErrorLanguages', 'updateDelay',
      'errorColor', 'tabmixColor', 'ignoreLinePatterns', 'markLinePatterns', 'colors', 'colorOnWhiteSpaceOnly',
      'indicatorStyle', 'lightIndicatorStyleLineWidth',
    ];
    const needsReload = reloadSettings
      .some(key => configChangeEvent.affectsConfiguration(`indentRainbow.${key}`));

    if (needsReload) {
      const actions = ['Reload now', 'Later'];

      vscode.window
        .showInformationMessage('The VSCode window needs to reload for the changes to take effect. Would you like to reload the window now?', ...actions)
        .then(action => {
          if (action === actions[0]) {
            vscode.commands.executeCommand('workbench.action.reloadWindow');
          }
        });
    }
	});
}
