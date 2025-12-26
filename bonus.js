// bonus.js

var longestCommonPrefix = function(strs) {
    if (strs.length === 0) {
        return "";
    }

    strs.sort();

    let firstWord = strs[0];
    let lastWord = strs[strs.length - 1];
    let commonPrefix = "";

    for (let i = 0; i < firstWord.length; i++) {
        if (firstWord[i] === lastWord[i]) {
            commonPrefix += firstWord[i];
        } else {
            break;
        }
    }

    return commonPrefix;
};