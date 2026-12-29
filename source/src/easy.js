// People say "don't", not "do not". Used for the fixed lines, both when they are recorded and when they are shown.
const not={do:"don't",does:"doesn't",did:"didn't",is:"isn't",are:"aren't",was:"wasn't",were:"weren't",have:"haven't",has:"hasn't",had:"hadn't",could:"couldn't",would:"wouldn't",should:"shouldn't",will:"won't"}
const cap=(a,b)=>a[0]===a[0].toUpperCase()?b[0].toUpperCase()+b.slice(1):b
export const easy=t=>/[A-Z]{3,}.*[A-Z]{3,}/.test(t)?t:t
 .replace(/\bcannot\b/gi,m=>cap(m,"can't"))
 .replace(/\b(do|does|did|is|are|was|were|have|has|had|could|would|should|will) not\b/gi,(m,a)=>cap(a,not[a.toLowerCase()]))
 .replace(/\b(I) am(?= \w)/g,"$1'm").replace(/\b(you|we|they) are(?= \w)/gi,"$1're")
 .replace(/\b(it|that|there|what|who|he|she) is(?= \w)/gi,"$1's")
 .replace(/\b(I|you|we|they) have(?= (?:\w+ed|been|had|got|never|seen|a|to|this|gone|put|just|actually)\b)(?! (?:a|to|this)\b)/gi,"$1've")
 .replace(/\b(I|you|we|they|it) will(?= \w)/gi,"$1'll").replace(/\bLet us\b/g,"Let's")
