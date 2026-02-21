from flask import Flask, render_template, request, jsonify
import numpy as np
from scipy.stats import norm

app = Flask(__name__)

@app.after_request
def add_cors(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    return response

@app.route('/api/simulate', methods=['OPTIONS'])
def simulate_preflight():
    return '', 204


def black_scholes(S, K, r, sigma, T, option_type='call'):
    """Calculate Black-Scholes option price."""
    if T <= 0:
        if option_type == 'call':
            return max(S - K, 0)
        else:
            return max(K - S, 0)
    
    d1 = (np.log(S / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    
    if option_type == 'call':
        price = S * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2)
    else:
        price = K * np.exp(-r * T) * norm.cdf(-d2) - S * norm.cdf(-d1)
    
    return float(price)


def monte_carlo_simulation(S0, K, r, sigma, T, N, steps, option_type='call'):
    """Run Monte Carlo simulation and return paths + statistics."""
    dt = T / steps
    
    # Generate random paths using GBM
    Z = np.random.standard_normal((N, steps))
    log_returns = (r - 0.5 * sigma**2) * dt + sigma * np.sqrt(dt) * Z
    
    # Build price paths
    log_prices = np.zeros((N, steps + 1))
    log_prices[:, 0] = np.log(S0)
    for t in range(1, steps + 1):
        log_prices[:, t] = log_prices[:, t-1] + log_returns[:, t-1]
    
    paths = np.exp(log_prices)
    final_prices = paths[:, -1]
    
    # Calculate payoffs
    if option_type == 'call':
        payoffs = np.maximum(final_prices - K, 0)
        itm_mask = final_prices > K
    else:
        payoffs = np.maximum(K - final_prices, 0)
        itm_mask = final_prices < K
    
    discounted_payoffs = np.exp(-r * T) * payoffs
    
    mc_price = float(np.mean(discounted_payoffs))
    std_error = float(np.std(discounted_payoffs) / np.sqrt(N))
    itm_prob = float(np.mean(itm_mask) * 100)
    
    # Sample paths for visualization (max 150)
    n_display = min(150, N)
    indices = np.random.choice(N, n_display, replace=False)
    sample_paths = paths[indices].tolist()
    mean_path = np.mean(paths, axis=0).tolist()
    
    # Distribution of final prices (histogram)
    hist, bin_edges = np.histogram(final_prices, bins=40)
    hist_data = {
        'counts': hist.tolist(),
        'bins': bin_edges.tolist()
    }
    
    # Confidence interval for option price
    ci_low = mc_price - 1.96 * std_error
    ci_high = mc_price + 1.96 * std_error
    
    bs_price = black_scholes(S0, K, r, sigma, T, option_type)
    
    return {
        'mc_price': round(mc_price, 6),
        'bs_price': round(bs_price, 6),
        'std_error': round(std_error, 6),
        'itm_prob': round(itm_prob, 2),
        'ci_low': round(ci_low, 6),
        'ci_high': round(ci_high, 6),
        'sample_paths': sample_paths,
        'mean_path': mean_path,
        'hist_data': hist_data,
        'steps': steps,
        'n_simulations': N,
        'n_displayed': n_display,
        'final_prices': {
            'min': round(float(np.min(final_prices)), 2),
            'max': round(float(np.max(final_prices)), 2),
            'mean': round(float(np.mean(final_prices)), 2),
            'std': round(float(np.std(final_prices)), 2),
        }
    }


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/simulate', methods=['POST'])
def simulate():
    data = request.get_json()
    
    S0 = float(data.get('spot', 100))
    K = float(data.get('strike', 100))
    r = float(data.get('rate', 0.05))
    sigma = float(data.get('volatility', 0.20))
    T = float(data.get('time', 1.0))
    N = int(data.get('simulations', 1000))
    steps = int(data.get('steps', 252))
    option_type = data.get('type', 'call')
    
    # Clamp inputs
    S0 = max(1, min(S0, 10000))
    K = max(1, min(K, 10000))
    r = max(0, min(r, 0.5))
    sigma = max(0.01, min(sigma, 2.0))
    T = max(0.01, min(T, 10.0))
    N = max(100, min(N, 10000))
    steps = max(50, min(steps, 504))
    
    try:
        result = monte_carlo_simulation(S0, K, r, sigma, T, N, steps, option_type)
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, port=5050)
