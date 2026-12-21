//! Small, safe numeric expression parser/evaluator used by the `calculate`
//! and `graph` tools. Replaces `meval` (whose latest release still pulls the
//! future-incompatible `nom 1.2`).

#[derive(Clone)]
enum Node {
    Number(f64),
    VarX,
    Neg(Box<Node>),
    Add(Box<Node>, Box<Node>),
    Sub(Box<Node>, Box<Node>),
    Mul(Box<Node>, Box<Node>),
    Div(Box<Node>, Box<Node>),
    Pow(Box<Node>, Box<Node>),
    Call(fn(f64) -> f64, Box<Node>),
}

/// Parsed expression ready for evaluation.
pub struct Expr {
    node: Node,
}

impl Expr {
    /// Parse `input`. Rejects unknown functions/identifiers and trailing text.
    pub fn parse(input: &str) -> Result<Self, String> {
        let mut parser = Parser {
            input: input.as_bytes(),
            pos: 0,
        };
        let node = parser.parse_expr()?;
        parser.skip_ws();
        if parser.pos != parser.input.len() {
            return Err(format!(
                "unexpected character '{}' at position {}",
                parser.input[parser.pos] as char, parser.pos
            ));
        }
        Ok(Self { node })
    }

    /// Evaluate the expression. `x` is required only if the expression uses `x`.
    pub fn eval(&self, x: Option<f64>) -> Result<f64, String> {
        eval_node(&self.node, x)
    }
}

fn eval_node(node: &Node, x: Option<f64>) -> Result<f64, String> {
    match node {
        Node::Number(n) => Ok(*n),
        Node::VarX => x.ok_or_else(|| "unknown variable 'x'".to_string()),
        Node::Neg(inner) => Ok(-eval_node(inner, x)?),
        Node::Add(a, b) => Ok(eval_node(a, x)? + eval_node(b, x)?),
        Node::Sub(a, b) => Ok(eval_node(a, x)? - eval_node(b, x)?),
        Node::Mul(a, b) => Ok(eval_node(a, x)? * eval_node(b, x)?),
        Node::Div(a, b) => Ok(eval_node(a, x)? / eval_node(b, x)?),
        Node::Pow(a, b) => Ok(eval_node(a, x)?.powf(eval_node(b, x)?)),
        Node::Call(func, arg) => Ok(func(eval_node(arg, x)?)),
    }
}

fn lookup_function(name: &str) -> Option<fn(f64) -> f64> {
    match name {
        "sqrt" => Some(f64::sqrt),
        "exp" => Some(f64::exp),
        "ln" => Some(f64::ln),
        "log" | "log10" => Some(f64::log10),
        "log2" => Some(f64::log2),
        "abs" => Some(f64::abs),
        "sin" => Some(f64::sin),
        "cos" => Some(f64::cos),
        "tan" => Some(f64::tan),
        "asin" => Some(f64::asin),
        "acos" => Some(f64::acos),
        "atan" => Some(f64::atan),
        "sinh" => Some(f64::sinh),
        "cosh" => Some(f64::cosh),
        "tanh" => Some(f64::tanh),
        "asinh" => Some(f64::asinh),
        "acosh" => Some(f64::acosh),
        "atanh" => Some(f64::atanh),
        "floor" => Some(f64::floor),
        "ceil" => Some(f64::ceil),
        "round" => Some(f64::round),
        "signum" => Some(f64::signum),
        _ => None,
    }
}

struct Parser<'a> {
    input: &'a [u8],
    pos: usize,
}

impl Parser<'_> {
    fn skip_ws(&mut self) {
        while matches!(self.input.get(self.pos), Some(b' ' | b'\t' | b'\n' | b'\r')) {
            self.pos += 1;
        }
    }

    fn peek(&self) -> Option<u8> {
        self.input.get(self.pos).copied()
    }

    fn parse_expr(&mut self) -> Result<Node, String> {
        let mut left = self.parse_term()?;
        loop {
            self.skip_ws();
            match self.peek() {
                Some(b'+') => {
                    self.pos += 1;
                    left = Node::Add(Box::new(left), Box::new(self.parse_term()?));
                }
                Some(b'-') => {
                    self.pos += 1;
                    left = Node::Sub(Box::new(left), Box::new(self.parse_term()?));
                }
                _ => break,
            }
        }
        Ok(left)
    }

    fn parse_term(&mut self) -> Result<Node, String> {
        let mut left = self.parse_unary()?;
        loop {
            self.skip_ws();
            match self.peek() {
                Some(b'*') => {
                    self.pos += 1;
                    left = Node::Mul(Box::new(left), Box::new(self.parse_unary()?));
                }
                Some(b'/') => {
                    self.pos += 1;
                    left = Node::Div(Box::new(left), Box::new(self.parse_unary()?));
                }
                _ => break,
            }
        }
        Ok(left)
    }

    fn parse_unary(&mut self) -> Result<Node, String> {
        self.skip_ws();
        match self.peek() {
            Some(b'+') => {
                self.pos += 1;
                self.parse_unary()
            }
            Some(b'-') => {
                self.pos += 1;
                Ok(Node::Neg(Box::new(self.parse_unary()?)))
            }
            _ => self.parse_power(),
        }
    }

    fn parse_power(&mut self) -> Result<Node, String> {
        let base = self.parse_primary()?;
        self.skip_ws();
        if self.peek() == Some(b'^') {
            self.pos += 1;
            let exponent = self.parse_unary()?;
            Ok(Node::Pow(Box::new(base), Box::new(exponent)))
        } else {
            Ok(base)
        }
    }

    fn parse_primary(&mut self) -> Result<Node, String> {
        self.skip_ws();
        match self.peek() {
            Some(b'(') => {
                self.pos += 1;
                let inner = self.parse_expr()?;
                self.skip_ws();
                if self.peek() != Some(b')') {
                    return Err(format!("expected ')' at position {}", self.pos));
                }
                self.pos += 1;
                Ok(inner)
            }
            Some(b) if b.is_ascii_digit() || b == b'.' => self.parse_number(),
            Some(b) if b.is_ascii_alphabetic() || b == b'_' => self.parse_identifier(),
            Some(b) => Err(format!(
                "unexpected character '{}' at position {}",
                b as char, self.pos
            )),
            None => Err("unexpected end of expression".to_string()),
        }
    }

    fn parse_number(&mut self) -> Result<Node, String> {
        let start = self.pos;
        while matches!(self.peek(), Some(b) if b.is_ascii_digit()) {
            self.pos += 1;
        }
        if self.peek() == Some(b'.') {
            self.pos += 1;
            while matches!(self.peek(), Some(b) if b.is_ascii_digit()) {
                self.pos += 1;
            }
        }
        let mut digits_end = self.pos;
        if matches!(self.peek(), Some(b'e' | b'E')) {
            let mut lookahead = self.pos + 1;
            if matches!(self.input.get(lookahead), Some(b'+' | b'-')) {
                lookahead += 1;
            }
            if matches!(self.input.get(lookahead), Some(b) if b.is_ascii_digit()) {
                self.pos = lookahead;
                while matches!(self.peek(), Some(b) if b.is_ascii_digit()) {
                    self.pos += 1;
                }
                digits_end = self.pos;
            }
        }
        if self.pos == start {
            return Err(format!("expected number at position {}", start));
        }
        let raw = std::str::from_utf8(&self.input[start..digits_end])
            .map_err(|_| "invalid number".to_string())?;
        let value = if raw.starts_with('.') {
            format!("0{raw}")
                .parse::<f64>()
                .map_err(|_| format!("invalid number '{raw}'"))?
        } else {
            raw.parse::<f64>()
                .map_err(|_| format!("invalid number '{raw}'"))?
        };
        Ok(Node::Number(value))
    }

    fn parse_identifier(&mut self) -> Result<Node, String> {
        let start = self.pos;
        while matches!(self.peek(), Some(b) if b.is_ascii_alphanumeric() || b == b'_') {
            self.pos += 1;
        }
        let name = std::str::from_utf8(&self.input[start..self.pos])
            .map_err(|_| "invalid identifier".to_string())?;
        self.skip_ws();
        if self.peek() == Some(b'(') {
            self.pos += 1;
            let arg = self.parse_expr()?;
            self.skip_ws();
            if self.peek() == Some(b',') {
                return Err(format!("function '{name}' takes exactly one argument"));
            }
            if self.peek() != Some(b')') {
                return Err(format!("expected ')' after function '{name}'"));
            }
            self.pos += 1;
            let func = lookup_function(name).ok_or_else(|| format!("unknown function '{name}'"))?;
            return Ok(Node::Call(func, Box::new(arg)));
        }
        match name {
            "x" => Ok(Node::VarX),
            "pi" => Ok(Node::Number(std::f64::consts::PI)),
            "e" => Ok(Node::Number(std::f64::consts::E)),
            _ => Err(format!("unknown variable or constant '{name}'")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn eval(expr: &str) -> f64 {
        Expr::parse(expr).unwrap().eval(None).unwrap()
    }

    #[test]
    fn precedence_and_associativity() {
        assert_eq!(eval("2 + 3 * 4"), 14.0);
        assert_eq!(eval("(2 + 3) * 4"), 20.0);
        assert_eq!(eval("-2^2"), -4.0);
        assert_eq!(eval("2^3^2"), 512.0);
        assert_eq!(eval("2^-2"), 0.25);
    }

    #[test]
    fn functions_and_constants() {
        assert!((eval("sin(pi/2)") - 1.0).abs() < 1e-12);
        assert!((eval("ln(e)") - 1.0).abs() < 1e-12);
        assert_eq!(eval("sqrt(144)"), 12.0);
        assert_eq!(eval("log10(1000)"), 3.0);
        assert_eq!(eval("log2(8)"), 3.0);
    }

    #[test]
    fn rejects_unknown_names_and_trailing_input() {
        assert!(Expr::parse("foo(1)").is_err());
        assert!(Expr::parse("1 + 2 extra").is_err());
        assert!(Expr::parse("x").unwrap().eval(None).is_err());
    }
}
